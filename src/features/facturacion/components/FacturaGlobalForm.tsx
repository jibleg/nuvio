"use client";

import { useEffect, useMemo, useState, useTransition, type ClipboardEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CalendarRange, Loader2, Plus, Save, Store, Trash2, Zap } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { todayISO } from "@/components/ui/DateField";
import { ROUTES } from "@/config/routes";
import {
  errorPeriodoGlobal,
  LARGO_FOLIO_VENTA,
  mesesDe,
  partidasGlobales,
  PERIODICIDADES,
  ventasPegadas,
} from "@/lib/cfdi/global";
import { totalDeBase } from "@/lib/cfdi/importes";
import { ETIQUETA_IVA, TRATAMIENTOS_IVA, type TratamientoIva } from "@/lib/cfdi/impuestos";
import { notifyError, notifySuccess } from "@/lib/toast";
import { guardarFacturaGlobalAction, listCatalogosFacturaAction, listEmisoresAction, timbrarFacturaAction } from "../actions";
import type { CatalogosFactura } from "../actions";
import type { EmisorListItem } from "../repositories/emisor-repository";
import type { FacturaDetalle } from "../types";
import { TotalesDesglose } from "./TotalesDesglose";

const inputClass =
  "w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink outline-none transition-all placeholder:text-muted focus:border-brand-400 focus:ring-4 focus:ring-brand-400/20";
const labelClass = "mb-1.5 block text-sm font-semibold text-ink-soft";
const PERIODICIDAD_INICIAL = "04";

type Fila = { key: string; folio: string; importe: string; iva: TratamientoIva };

const filaVacia = (): Fila => ({ key: crypto.randomUUID(), folio: "", importe: "", iva: "16" });
const estaVacia = (f: Fila) => !f.folio.trim() && !f.importe;

function filasDe(factura: FacturaDetalle): Fila[] {
  return factura.conceptos.map((c) => ({
    key: crypto.randomUUID(),
    folio: c.identificacion ?? "",
    importe: totalDeBase(c.importe, c).toFixed(2),
    iva: c.iva,
  }));
}

/** Alta y edición (con `initial`) de la factura global al público en general. */
export function FacturaGlobalForm({ initial }: { initial?: FacturaDetalle }) {
  const router = useRouter();
  const [emisores, setEmisores] = useState<EmisorListItem[]>([]);
  const [catalogos, setCatalogos] = useState<CatalogosFactura | null>(null);

  const hoy = todayISO();
  const [idEmpresaEmisora, setIdEmpresaEmisora] = useState(initial ? String(initial.idEmpresaEmisora) : "");
  const [idFormaPago, setIdFormaPago] = useState(initial ? String(initial.idFormaPago) : "");
  const [periodicidad, setPeriodicidad] = useState(initial?.global?.periodicidad ?? PERIODICIDAD_INICIAL);
  const [meses, setMeses] = useState(initial?.global?.meses ?? hoy.slice(5, 7));
  const [anio, setAnio] = useState(initial?.global?.anio ?? Number(hoy.slice(0, 4)));
  const [observacion, setObservacion] = useState(initial?.observacion ?? "");
  const [incluyeIva, setIncluyeIva] = useState(true);
  // Las llaves se generan en el navegador: en el servidor saldrían distintas.
  const [filas, setFilas] = useState<Fila[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setFilas(initial ? filasDe(initial) : [filaVacia()]);
    listEmisoresAction().then((data) => {
      setEmisores(data);
      if (!initial && data.length === 1) setIdEmpresaEmisora(String(data[0].id));
    });
    listCatalogosFacturaAction().then(setCatalogos);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const capturadas = useMemo(() => filas.filter((f) => !estaVacia(f)), [filas]);
  const resumen = useMemo(
    () =>
      partidasGlobales(
        capturadas
          .map((f) => ({ folio: f.folio, importe: Number(f.importe) || 0, iva: f.iva }))
          .filter((v) => v.importe > 0),
        incluyeIva,
      ),
    [capturadas, incluyeIva],
  );

  const actualizar = (key: string, cambios: Partial<Fila>) =>
    setFilas((prev) => prev.map((f) => (f.key === key ? { ...f, ...cambios } : f)));

  function cambiarPeriodicidad(nueva: string) {
    setPeriodicidad(nueva);
    if (!mesesDe(nueva).some((m) => m.clave === meses)) setMeses(mesesDe(nueva)[0].clave);
  }

  /** Pegar un rango de Excel sobre un folio agrega una venta por renglón. */
  function pegar(e: ClipboardEvent, key: string) {
    const ventas = ventasPegadas(e.clipboardData.getData("text"));
    if (!ventas || ventas.length === 0) return;
    e.preventDefault();
    setFilas((prev) =>
      prev.flatMap((f) => {
        if (f.key !== key) return [f];
        const nuevas = ventas.map((v) => ({ ...v, key: crypto.randomUUID() }));
        return estaVacia(f) ? nuevas : [f, ...nuevas];
      }),
    );
  }

  function validar(): string | null {
    if (!idEmpresaEmisora) return "Selecciona la empresa emisora.";
    const errorPeriodo = errorPeriodoGlobal({ periodicidad, meses, anio }, hoy);
    if (errorPeriodo) return errorPeriodo;
    if (!idFormaPago) return "Selecciona la forma de pago.";
    if (capturadas.length === 0) return "Agrega al menos una venta.";
    const sinFolio = capturadas.find((f) => !f.folio.trim());
    if (sinFolio) return "Cada venta necesita su folio o número de ticket.";
    const sinImporte = capturadas.find((f) => !(Number(f.importe) > 0));
    if (sinImporte) return `La venta ${sinImporte.folio} necesita un importe mayor a cero.`;
    return null;
  }

  const guardar = (irATimbrar: boolean) => {
    const mensaje = validar();
    setError(mensaje);
    if (mensaje) return;
    startTransition(async () => {
      const result = await guardarFacturaGlobalAction(
        {
          idEmpresaEmisora: Number(idEmpresaEmisora),
          idFormaPago: Number(idFormaPago),
          observacion,
          global: { periodicidad, meses, anio },
          incluyeIva,
          ventas: capturadas.map((f) => ({ folio: f.folio, importe: Number(f.importe), iva: f.iva })),
        },
        initial?.id ?? null,
      );
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (irATimbrar) {
        const timbrado = await timbrarFacturaAction(result.id);
        if (timbrado?.error) {
          setError(timbrado.error);
          notifyError(timbrado.error);
        } else notifySuccess("Factura global timbrada.");
      }
      router.push(`${ROUTES.facturacion}/${result.id}`);
      router.refresh();
    });
  };

  const anioActual = Number(hoy.slice(0, 4));

  return (
    <div className="space-y-5">
      <Card
        title={
          <span className="flex items-center gap-2">
            <CalendarRange className="h-4 w-4 shrink-0 text-brand-600" />
            Periodo y datos
          </span>
        }
        description="El receptor es siempre “Público en general”, con el uso y régimen que pide el SAT."
        bodyClassName="p-5"
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="global-periodicidad" className={labelClass}>
              Periodicidad
            </label>
            <select
              id="global-periodicidad"
              className={inputClass}
              value={periodicidad}
              onChange={(e) => cambiarPeriodicidad(e.target.value)}
            >
              {PERIODICIDADES.map((p) => (
                <option key={p.clave} value={p.clave}>
                  {p.nombre}
                  {p.clave === "05" && " (solo régimen 621)"}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="global-meses" className={labelClass}>
              Mes
            </label>
            <select id="global-meses" className={inputClass} value={meses} onChange={(e) => setMeses(e.target.value)}>
              {mesesDe(periodicidad).map((m) => (
                <option key={m.clave} value={m.clave}>
                  {m.nombre}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="global-anio" className={labelClass}>
              Año
            </label>
            <select
              id="global-anio"
              className={inputClass}
              value={anio}
              onChange={(e) => setAnio(Number(e.target.value))}
            >
              {[anioActual, anioActual - 1].map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="global-emisora" className={labelClass}>
              Empresa emisora
            </label>
            <select
              id="global-emisora"
              className={inputClass}
              value={idEmpresaEmisora}
              onChange={(e) => setIdEmpresaEmisora(e.target.value)}
            >
              <option value="">Selecciona…</option>
              {emisores.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nombreComercial} · {e.rfc}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="global-forma" className={labelClass}>
              Forma de pago
            </label>
            <select
              id="global-forma"
              className={inputClass}
              value={idFormaPago}
              onChange={(e) => setIdFormaPago(e.target.value)}
              title="La forma con la que se cobró la mayor parte de las ventas"
            >
              <option value="">Selecciona…</option>
              {catalogos?.formasPago.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.clave} — {f.descripcion}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="global-observacion" className={labelClass}>
              Observaciones (opcional)
            </label>
            <input
              id="global-observacion"
              className={inputClass}
              maxLength={500}
              value={observacion}
              onChange={(e) => setObservacion(e.target.value)}
            />
          </div>
        </div>
      </Card>

      <Card
        title={
          <span className="flex items-center gap-2">
            <Store className="h-4 w-4 shrink-0 text-brand-600" />
            Ventas
          </span>
        }
        description="Un renglón por ticket o por corte de caja. Puedes copiar de Excel las columnas folio, importe e IVA y pegarlas en un folio."
        action={
          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-ink-soft">
            <input
              type="checkbox"
              className="h-4 w-4 cursor-pointer rounded border-line accent-brand-600"
              checked={incluyeIva}
              onChange={(e) => setIncluyeIva(e.target.checked)}
            />
            Los importes ya incluyen IVA
          </label>
        }
        bodyClassName="space-y-4 p-5"
      >
        <div className="max-h-[32rem] overflow-auto rounded-2xl border border-line">
          <table className="w-full min-w-[520px] text-sm">
            <thead className="sticky top-0 z-10 bg-surface">
              <tr className="border-b border-line bg-cloud/40 text-left text-xs font-semibold uppercase tracking-wide text-muted">
                <th className="px-4 py-2.5">Folio o ticket</th>
                <th className="px-4 py-2.5">Importe</th>
                <th className="px-4 py-2.5">IVA</th>
                <th className="w-12 px-2 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.key} className="border-b border-line/60 last:border-0">
                  <td className="px-3 py-2">
                    <input
                      aria-label="Folio o ticket"
                      className={inputClass}
                      maxLength={LARGO_FOLIO_VENTA}
                      value={f.folio}
                      onChange={(e) => actualizar(f.key, { folio: e.target.value })}
                      onPaste={(e) => pegar(e, f.key)}
                      placeholder="Ej. T-1045"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      aria-label="Importe"
                      className={`${inputClass} text-right`}
                      value={f.importe}
                      onChange={(e) => actualizar(f.key, { importe: e.target.value })}
                      placeholder="0.00"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <select
                      aria-label="IVA"
                      className={inputClass}
                      value={f.iva}
                      onChange={(e) => actualizar(f.key, { iva: e.target.value as TratamientoIva })}
                    >
                      {TRATAMIENTOS_IVA.map((t) => (
                        <option key={t} value={t}>
                          {ETIQUETA_IVA[t]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-2 py-2">
                    <button
                      type="button"
                      onClick={() => setFilas((prev) => prev.filter((x) => x.key !== f.key))}
                      disabled={filas.length === 1}
                      aria-label="Quitar venta"
                      className="grid h-8 w-8 place-items-center rounded-full text-muted transition-colors hover:bg-red-500/10 hover:text-red-500 disabled:opacity-30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <button
            type="button"
            onClick={() => setFilas((prev) => [...prev, { ...filaVacia(), iva: prev.at(-1)?.iva ?? "16" }])}
            className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm font-semibold text-ink-soft transition-colors hover:border-brand-300 hover:text-brand-700 dark:hover:text-brand-300"
          >
            <Plus className="h-4 w-4" />
            Agregar venta
          </button>
          <div className="w-full rounded-xl border border-line bg-cloud/40 p-3.5 sm:w-72">
            <span className={labelClass}>
              {capturadas.length} {capturadas.length === 1 ? "venta" : "ventas"}
            </span>
            <TotalesDesglose conceptos={resumen} className="w-full" />
          </div>
        </div>
      </Card>

      {error && (
        <p className="flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-3.5 py-2.5 text-sm font-medium text-red-500">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={isPending}
          onClick={() => guardar(false)}
          className="inline-flex items-center gap-2 rounded-full border border-line px-5 py-2.5 text-sm font-semibold text-ink-soft transition-colors hover:border-brand-300 hover:text-brand-700 disabled:opacity-70 dark:hover:text-brand-300"
        >
          <Save className="h-4 w-4" />
          Guardar borrador
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() => guardar(true)}
          className="inline-flex items-center gap-2 rounded-full bg-brand-700 px-5 py-2.5 text-sm font-semibold text-white shadow-glow transition-colors hover:bg-brand-800 disabled:opacity-70 dark:bg-brand-600 dark:text-brand-950 dark:hover:bg-brand-500"
        >
          {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
          Timbrar factura global
        </button>
      </div>
    </div>
  );
}
