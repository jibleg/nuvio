"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Banknote, Loader2, Save, User, Zap } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { DateField, FECHA_MINIMA_OPERACION, todayISO } from "@/components/ui/DateField";
import { EmptyState } from "@/components/ui/EmptyState";
import { SearchableSelect } from "@/components/ui/SearchableSelect";
import { ROUTES } from "@/config/routes";
import type { ContactoListItem } from "@/features/contactos-facturacion";
import { notifyError, notifySuccess } from "@/lib/toast";
import type { CatalogoItem } from "@/lib/cfdi/catalogos";
import {
  crearBorradorPagoAction,
  listCatalogosFacturaAction,
  listClientesFacturablesAction,
  listFacturasPorPagarAction,
  timbrarPagoAction,
} from "../actions";
import { repartirPago } from "../reparto-pago";
import type { FacturaPorPagar } from "../types";

const inputClass =
  "w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink outline-none transition-all placeholder:text-muted focus:border-brand-400 focus:ring-4 focus:ring-brand-400/20";
const labelClass = "mb-1.5 block text-sm font-semibold text-ink-soft";
const sectionHeader = "flex items-center gap-2";

const formatoMoneda = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

const suma = (importes: Record<number, string>) =>
  Math.round(Object.values(importes).reduce((t, v) => t + (Number(v) || 0), 0) * 100) / 100;

/** De la más antigua a la más reciente: el orden en que se liquidan. */
const porAntiguedad = (a: FacturaPorPagar, b: FacturaPorPagar) =>
  (a.fechaTimbrado ?? "").localeCompare(b.fechaTimbrado ?? "") || a.id - b.id;

export function PagoForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const contactoInicial = searchParams.get("contacto");
  /** Al llegar desde "Abonar", solo esa factura se prellena; las demás del cliente quedan en blanco. */
  const facturaInicial = Number(searchParams.get("factura")) || null;

  const [clientes, setClientes] = useState<ContactoListItem[]>([]);
  const [formasPago, setFormasPago] = useState<CatalogoItem[]>([]);
  const [idContacto, setIdContacto] = useState(contactoInicial ?? "");
  /** Todas las del cliente; un pago solo puede cubrir las de una misma empresa emisora. */
  const [porPagar, setPorPagar] = useState<FacturaPorPagar[]>([]);
  const [idEmisora, setIdEmisora] = useState<number | null>(null);
  const [cargandoFacturas, setCargandoFacturas] = useState(false);

  const [idFormaPago, setIdFormaPago] = useState("");
  const [fechaPago, setFechaPago] = useState(todayISO());
  const [numeroOperacion, setNumeroOperacion] = useState("");
  const [importes, setImportes] = useState<Record<number, string>>({});
  /** Lo que entregó el cliente; `null` = no se capturó y el pago es la suma de los abonos. */
  const [recibido, setRecibido] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    listClientesFacturablesAction().then(setClientes);
    listCatalogosFacturaAction().then((c) => setFormasPago(c.formasPago));
  }, []);

  useEffect(() => {
    setRecibido(null);
    setImportes({});
    if (!idContacto) {
      setPorPagar([]);
      return;
    }
    // Si se cambia de cliente antes de que responda, su lista ya no aplica.
    let vigente = true;
    setCargandoFacturas(true);
    listFacturasPorPagarAction(Number(idContacto)).then((respuesta) => {
      if (!vigente) return;
      const lista = [...respuesta].sort(porAntiguedad);
      const inicial = lista.find((f) => f.id === facturaInicial);
      setPorPagar(lista);
      setIdEmisora((inicial ?? lista[0])?.idEmpresaEmisora ?? null);
      if (inicial) setImportes({ [inicial.id]: inicial.saldo.toFixed(2) });
      setCargandoFacturas(false);
    });
    return () => {
      vigente = false;
    };
  }, [idContacto, contactoInicial, facturaInicial]);

  const emisoras = useMemo(
    () => [...new Map(porPagar.map((f) => [f.idEmpresaEmisora, f.emisorNombre ?? "—"])).entries()],
    [porPagar],
  );
  const facturas = useMemo(() => porPagar.filter((f) => f.idEmpresaEmisora === idEmisora), [porPagar, idEmisora]);
  const adeudo = Math.round(facturas.reduce((t, f) => t + f.saldo, 0) * 100) / 100;
  const total = suma(importes);
  /** Lo recibido que aún no está en ninguna factura (negativo si se repartió de más). */
  const porAplicar = recibido === null ? 0 : Math.round(((Number(recibido) || 0) - total) * 100) / 100;

  /** Reparte lo recibido: primero la factura desde la que se llegó ("Abonar") y luego de la más antigua a la más reciente. */
  function repartir(valor: string) {
    if (valor === "") {
      setRecibido(null);
      setImportes({});
      return;
    }
    setRecibido(valor);
    const orden = [...facturas].sort((a, b) => Number(b.id === facturaInicial) - Number(a.id === facturaInicial));
    const { abonos } = repartirPago(orden, Number(valor) || 0);
    setImportes(Object.fromEntries([...abonos].map(([id, abono]) => [id, abono.toFixed(2)])));
  }

  function cambiarEmisora(id: number) {
    setIdEmisora(id);
    setRecibido(null);
    setImportes({});
  }

  function validar(): string | null {
    if (!idContacto) return "Selecciona el cliente.";
    if (facturas.length === 0) return "Este cliente no tiene facturas a crédito con saldo pendiente.";
    if (!idFormaPago) return "Selecciona la forma de pago.";
    if (!fechaPago) return "Indica la fecha del pago.";
    for (const f of facturas) {
      const abono = Number(importes[f.id]) || 0;
      if (abono < 0) return `El abono de la factura ${f.serie ?? ""}${f.folio ?? ""} no puede ser negativo.`;
      if (abono > f.saldo + 0.009) {
        return `El abono de la factura ${f.serie ?? ""}${f.folio ?? ""} excede su saldo (${formatoMoneda.format(f.saldo)}).`;
      }
    }
    if (total <= 0) return "Captura el monto recibido o el abono de al menos una factura.";
    if (porAplicar > 0 && total >= adeudo) {
      return `El monto recibido supera lo que debe el cliente por ${formatoMoneda.format(porAplicar)}.`;
    }
    if (porAplicar !== 0) {
      return `Los abonos suman ${formatoMoneda.format(total)} y recibiste ${formatoMoneda.format(Number(recibido) || 0)}: ajústalos para que coincidan.`;
    }
    return null;
  }

  const registrar = (irATimbrar: boolean) => {
    const mensaje = validar();
    if (mensaje) {
      setError(mensaje);
      return;
    }
    setError(null);
    startTransition(async () => {
      const documentos = facturas
        .map((f) => ({ idFactura: f.id, importePagado: Number(importes[f.id]) || 0 }))
        .filter((d) => d.importePagado > 0);
      const result = await crearBorradorPagoAction(documentos, {
        idFormaPago: Number(idFormaPago),
        fechaPago,
        numeroOperacion,
        cuentaOrdenante: null,
        cuentaBeneficiario: null,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (irATimbrar) {
        // Si falla queda como borrador: su detalle permite reintentar o eliminarlo.
        const timbrado = await timbrarPagoAction(result.id);
        if (timbrado?.error) notifyError(timbrado.error);
        else notifySuccess("Pago registrado y timbrado.");
      }
      router.push(`${ROUTES.facturacion}/pagos/${result.id}`);
      router.refresh();
    });
  };

  return (
    <div className="space-y-5">
      <Card
        title={
          <span className={sectionHeader}>
            <User className="h-4 w-4 shrink-0 text-brand-600" />
            Cliente
          </span>
        }
        bodyClassName="p-5"
      >
        <SearchableSelect
          value={idContacto}
          onChange={setIdContacto}
          searchPlaceholder="Buscar cliente…"
          options={clientes.map((c) => ({ value: String(c.id), label: c.nombreComercial ?? c.razonSocial, sublabel: c.rfc }))}
        />
      </Card>

      {idContacto && (
        <Card
          title={
            <span className={sectionHeader}>
              <Banknote className="h-4 w-4 shrink-0 text-brand-600" />
              Facturas por pagar
            </span>
          }
          bodyClassName="p-5"
        >
          {cargandoFacturas ? (
            <p className="text-sm text-muted">Buscando facturas con saldo pendiente…</p>
          ) : facturas.length === 0 ? (
            <EmptyState
              icon={Banknote}
              title="Sin saldo pendiente"
              description="Este cliente no tiene facturas a crédito (PPD) con saldo por cobrar."
            />
          ) : (
            <>
              {emisoras.length > 1 && (
                <div className="mb-4">
                  <label htmlFor="pago-emisora" className={labelClass}>
                    Empresa que recibió el pago
                  </label>
                  <select
                    id="pago-emisora"
                    className={inputClass}
                    value={idEmisora ?? ""}
                    onChange={(e) => cambiarEmisora(Number(e.target.value))}
                  >
                    {emisoras.map(([id, nombre]) => (
                      <option key={id} value={id}>
                        {nombre}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label htmlFor="pago-recibido" className={labelClass}>
                    Monto recibido
                  </label>
                  <input
                    id="pago-recibido"
                    type="number"
                    min={0}
                    step="0.01"
                    className={`${inputClass} text-right font-semibold`}
                    value={recibido ?? (total > 0 ? total.toFixed(2) : "")}
                    onChange={(e) => repartir(e.target.value)}
                    placeholder="0.00"
                  />
                </div>
                <div>
                  <span className={labelClass}>Forma de pago</span>
                  <SearchableSelect
                    value={idFormaPago}
                    onChange={setIdFormaPago}
                    searchPlaceholder="Buscar forma de pago…"
                    options={formasPago.map((f) => ({
                      value: String(f.id),
                      label: f.clave,
                      sublabel: f.descripcion ?? undefined,
                    }))}
                  />
                </div>
                <div>
                  <span className={labelClass}>Fecha del pago</span>
                  <DateField
                    value={fechaPago}
                    onChange={setFechaPago}
                    min={FECHA_MINIMA_OPERACION}
                    max={todayISO()}
                  />
                </div>
                <div>
                  <span className={labelClass}>
                    Referencia <span className="font-normal text-muted">(opcional)</span>
                  </span>
                  <input
                    className={inputClass}
                    value={numeroOperacion}
                    onChange={(e) => setNumeroOperacion(e.target.value)}
                    placeholder="Núm. de operación"
                  />
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-muted">
                <p>El monto se reparte solo, de la factura más antigua a la más reciente. Puedes ajustar cada abono.</p>
                <button
                  type="button"
                  onClick={() => repartir(adeudo.toFixed(2))}
                  className="font-semibold text-brand-700 hover:underline dark:text-brand-300"
                >
                  Liquidar todo: {formatoMoneda.format(adeudo)}
                </button>
              </div>
              <div className="mt-2 overflow-hidden rounded-2xl border border-line">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line bg-cloud/40 text-left text-xs font-semibold uppercase tracking-wide text-muted">
                      <th className="px-4 py-2.5">Factura</th>
                      <th className="px-4 py-2.5 text-center">Parcialidad</th>
                      <th className="px-4 py-2.5 text-right">Saldo</th>
                      <th className="px-4 py-2.5 text-right">Abono</th>
                    </tr>
                  </thead>
                  <tbody>
                    {facturas.map((f) => (
                      <tr key={f.id} className="border-b border-line/60 last:border-0">
                        <td className="px-4 py-3">
                          <p className="font-medium text-ink">
                            {f.serie ?? ""}
                            {f.folio ?? ""}
                          </p>
                          <p className="font-mono text-xs text-muted">{f.folioFiscal}</p>
                        </td>
                        <td className="px-4 py-3 text-center text-ink-soft">{f.siguienteParcialidad}</td>
                        <td className="px-4 py-3 text-right text-ink-soft">{formatoMoneda.format(f.saldo)}</td>
                        <td className="px-4 py-3 text-right">
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            value={importes[f.id] ?? ""}
                            onChange={(e) => setImportes((prev) => ({ ...prev, [f.id]: e.target.value }))}
                            className={`${inputClass} w-32 text-right`}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-cloud/40 font-semibold text-ink">
                      <td className="px-4 py-2.5" colSpan={3}>
                        Monto total del pago
                      </td>
                      <td className="px-4 py-2.5 text-right">{formatoMoneda.format(total)}</td>
                    </tr>
                    {porAplicar !== 0 && (
                      <tr className="bg-sunrise-300/20 text-ink dark:bg-sunrise-400/10">
                        <td className="px-4 py-2.5" colSpan={3}>
                          {porAplicar > 0
                            ? total >= adeudo
                              ? "Recibido de más: el cliente no debe tanto"
                              : "Recibido sin aplicar"
                            : "Abonado de más respecto a lo recibido"}
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold">
                          {formatoMoneda.format(Math.abs(porAplicar))}
                        </td>
                      </tr>
                    )}
                  </tfoot>
                </table>
              </div>
            </>
          )}
        </Card>
      )}

      {error && (
        <p className="flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-3.5 py-2.5 text-sm font-medium text-red-500">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </p>
      )}

      {idContacto && facturas.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={isPending}
            onClick={() => registrar(false)}
            className="inline-flex items-center gap-2 rounded-full border border-line px-5 py-2.5 text-sm font-semibold text-ink-soft transition-colors hover:border-brand-300 hover:text-brand-700 disabled:opacity-70 dark:hover:text-brand-300"
          >
            <Save className="h-4 w-4" />
            Guardar borrador
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={() => registrar(true)}
            className="inline-flex items-center gap-2 rounded-full bg-brand-700 px-5 py-2.5 text-sm font-semibold text-white shadow-glow transition-colors hover:bg-brand-800 disabled:opacity-70 dark:bg-brand-600 dark:text-brand-950 dark:hover:bg-brand-500"
          >
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
            Registrar y timbrar
          </button>
        </div>
      )}
    </div>
  );
}
