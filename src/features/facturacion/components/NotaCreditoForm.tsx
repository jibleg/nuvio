"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, FileText, Loader2, Percent, ReceiptText, Save, Undo2, Zap } from "lucide-react";
import { ButtonGroup, type ButtonGroupOption } from "@/components/ui/ButtonGroup";
import { Card } from "@/components/ui/Card";
import { ROUTES } from "@/config/routes";
import type { CatalogoItem } from "@/lib/cfdi/catalogos";
import { totalesFactura } from "@/lib/cfdi/impuestos";
import { notifyError, notifySuccess } from "@/lib/toast";
import { crearNotaCreditoAction, timbrarFacturaAction } from "../actions";
import { partidasNota } from "../nota-credito";
import { RELACIONES_NOTA, type ContenidoNota, type FacturaDetalle, type RelacionNota } from "../types";
import { TotalesDesglose } from "./TotalesDesglose";

const inputClass =
  "w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink outline-none transition-all placeholder:text-muted focus:border-brand-400 focus:ring-4 focus:ring-brand-400/20";
const labelClass = "mb-1.5 block text-sm font-semibold text-ink-soft";
const formatoMoneda = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
const formatoPrecio = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  maximumFractionDigits: 4,
});

type Modo = ContenidoNota["modo"];
const MODOS: ButtonGroupOption<Modo>[] = [
  { value: "monto", label: "Por monto", icon: Percent, accent: "from-brand-400 to-aurora-500", tint: "text-brand-500" },
  { value: "conceptos", label: "Por conceptos", icon: Undo2, accent: "from-sunrise-300 to-sunrise-500", tint: "text-sunrise-500" },
];

/** `null` si el total es válido; el servidor lo vuelve a comprobar con la factura bloqueada. */
function errorTotal(total: number, disponible: number): string | null {
  return total > disponible
    ? `Supera lo que queda por acreditar de la factura: ${formatoMoneda.format(disponible)}.`
    : null;
}

export function NotaCreditoForm({
  factura,
  disponible,
  saldoPendiente,
  formasPago,
  idFormaPagoInicial,
}: {
  factura: FacturaDetalle;
  /** Total de la factura menos sus notas de crédito vivas. */
  disponible: number;
  /** Solo en facturas a crédito (PPD). */
  saldoPendiente: number | null;
  formasPago: CatalogoItem[];
  idFormaPagoInicial: number | null;
}) {
  const router = useRouter();
  const [modo, setModo] = useState<Modo>("monto");
  const [tipoRelacion, setTipoRelacion] = useState<RelacionNota>("01");
  const [idFormaPago, setIdFormaPago] = useState(idFormaPagoInicial ? String(idFormaPagoInicial) : "");
  const [observacion, setObservacion] = useState("");
  const [monto, setMonto] = useState("");
  const [concepto, setConcepto] = useState("Descuento sobre factura");
  /** Piezas por posición del concepto; vacío = no se devuelve. */
  const [cantidades, setCantidades] = useState<Record<number, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const contenido: ContenidoNota =
    modo === "monto"
      ? { modo, monto: Number(monto) || 0, concepto: concepto.trim() }
      : {
          modo,
          partidas: factura.conceptos
            .map((_, indice) => ({ indice, cantidad: Number(cantidades[indice]) || 0 }))
            .filter((p) => p.cantidad > 0),
        };
  const partidas = partidasNota(factura.conceptos, contenido);
  const resumen = "error" in partidas ? [] : partidas;
  const total = totalesFactura(resumen).total;
  const excede = errorTotal(total, disponible);
  const aFavor = saldoPendiente !== null && total > saldoPendiente ? total - saldoPendiente : 0;

  function cambiarModo(nuevo: Modo) {
    setModo(nuevo);
    setTipoRelacion(nuevo === "conceptos" ? "03" : "01");
    setError(null);
  }

  function acreditarTodo() {
    setError(null);
    if (modo === "monto") setMonto(disponible.toFixed(2));
    else setCantidades(Object.fromEntries(factura.conceptos.map((c, i) => [i, String(c.cantidad)])));
  }

  const guardar = (irATimbrar: boolean) => {
    const mensaje =
      ("error" in partidas ? partidas.error : null) ??
      excede ??
      (modo === "monto" && !concepto.trim() ? "Describe el descuento o ajuste." : null) ??
      (!idFormaPago ? "Selecciona la forma de pago." : null);
    setError(mensaje);
    if (mensaje) return;
    startTransition(async () => {
      const result = await crearNotaCreditoAction({
        idFactura: factura.id,
        tipoRelacion,
        idFormaPago: Number(idFormaPago),
        observacion,
        contenido,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (irATimbrar) {
        // Si el SAT la rechaza queda como borrador: su detalle permite reintentar o eliminarla.
        const timbrado = await timbrarFacturaAction(result.id);
        if (timbrado?.error) notifyError(timbrado.error);
        else notifySuccess("Nota de crédito timbrada.");
      }
      router.push(`${ROUTES.facturacion}/${result.id}`);
      router.refresh();
    });
  };

  return (
    <div className="space-y-5">
      <Card
        title={
          <span className="flex items-center gap-2">
            <FileText className="h-4 w-4 shrink-0 text-brand-600" />
            Factura {factura.serie ?? ""}
            {factura.folio ?? ""} · {factura.receptorNombre}
          </span>
        }
        description={<span className="font-mono text-xs">{factura.folioFiscal}</span>}
        bodyClassName="p-5"
      >
        <dl className="flex flex-wrap gap-x-10 gap-y-3 text-sm">
          {(
            [
              ["Total", Number(factura.total ?? 0)],
              ["Por acreditar", disponible],
              ...(saldoPendiente === null ? [] : [["Saldo por cobrar", saldoPendiente]]),
            ] as [string, number][]
          ).map(([etiqueta, valor]) => (
            <div key={etiqueta}>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{etiqueta}</dt>
              <dd className="mt-0.5 font-display text-lg font-bold tabular-nums text-ink">{formatoMoneda.format(valor)}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card
        title={
          <span className="flex items-center gap-2">
            <ReceiptText className="h-4 w-4 shrink-0 text-brand-600" />
            Qué se acredita
          </span>
        }
        action={
          <button
            type="button"
            onClick={acreditarTodo}
            className="rounded-full border border-line px-3.5 py-2 text-xs font-semibold text-ink-soft transition-colors hover:border-brand-300 hover:text-brand-700 dark:hover:text-brand-300"
          >
            {modo === "monto" ? "Todo lo disponible" : "Todas las piezas"}
          </button>
        }
        bodyClassName="space-y-4 p-5"
      >
        <ButtonGroup aria-label="Cómo acreditar" value={modo} onChange={cambiarModo} options={MODOS} />

        {modo === "monto" ? (
          <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
            <div>
              <label htmlFor="nota-monto" className={labelClass}>
                Monto (con impuestos)
              </label>
              <input
                id="nota-monto"
                type="number"
                min={0}
                step="0.01"
                className={`${inputClass} text-right`}
                value={monto}
                onChange={(e) => setMonto(e.target.value)}
                placeholder="0.00"
              />
            </div>
            <div>
              <label htmlFor="nota-concepto" className={labelClass}>
                Descripción
              </label>
              <input
                id="nota-concepto"
                className={inputClass}
                maxLength={1000}
                value={concepto}
                onChange={(e) => setConcepto(e.target.value)}
              />
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-line">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-b border-line bg-cloud/40 text-left text-xs font-semibold uppercase tracking-wide text-muted">
                  <th className="px-4 py-2.5">Concepto</th>
                  <th className="px-4 py-2.5 text-right">Precio</th>
                  <th className="px-4 py-2.5 text-right">Facturado</th>
                  <th className="px-4 py-2.5 text-right">Se acredita</th>
                </tr>
              </thead>
              <tbody>
                {factura.conceptos.map((c, i) => (
                  <tr key={i} className="border-b border-line/60 last:border-0">
                    <td className="px-4 py-3 font-medium text-ink">
                      {c.descripcion}
                      {c.identificacion && <span className="block text-xs font-normal text-muted">{c.identificacion}</span>}
                    </td>
                    <td className="px-4 py-3 text-right text-ink-soft">{formatoPrecio.format(c.valorUnitario)}</td>
                    <td className="px-4 py-3 text-right text-ink-soft">{c.cantidad}</td>
                    <td className="px-4 py-3">
                      <input
                        type="number"
                        min={0}
                        max={c.cantidad}
                        step={1}
                        aria-label={`Cantidad a acreditar de ${c.descripcion}`}
                        className={`${inputClass} ml-auto block w-24 text-right`}
                        value={cantidades[i] ?? ""}
                        onChange={(e) => setCantidades((prev) => ({ ...prev, [i]: e.target.value }))}
                        placeholder="0"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="grid gap-4 border-t border-line pt-4 lg:grid-cols-[1fr_17rem]">
          <div className="grid content-start gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="nota-relacion" className={labelClass}>
                Motivo
              </label>
              <select
                id="nota-relacion"
                className={inputClass}
                value={tipoRelacion}
                onChange={(e) => setTipoRelacion(e.target.value as RelacionNota)}
              >
                {RELACIONES_NOTA.map((r) => (
                  <option key={r.clave} value={r.clave}>
                    {r.clave} — {r.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="nota-forma" className={labelClass}>
                Forma de pago
              </label>
              <select
                id="nota-forma"
                className={inputClass}
                value={idFormaPago}
                onChange={(e) => setIdFormaPago(e.target.value)}
              >
                <option value="">Selecciona…</option>
                {formasPago.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.clave} — {f.descripcion}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="nota-observacion" className={labelClass}>
                Observaciones (opcional)
              </label>
              <input
                id="nota-observacion"
                className={inputClass}
                maxLength={500}
                value={observacion}
                onChange={(e) => setObservacion(e.target.value)}
              />
            </div>
          </div>
          <div className="rounded-xl border border-line bg-cloud/40 p-3.5">
            <span className={labelClass}>Resumen</span>
            <TotalesDesglose conceptos={resumen} className="w-full" />
            {excede ? (
              <p className="mt-2 text-xs font-medium text-red-500">{excede}</p>
            ) : (
              aFavor > 0 && (
                <p className="mt-2 text-xs text-muted">
                  Supera el saldo por cobrar: {formatoMoneda.format(aFavor)} quedan a favor del cliente.
                </p>
              )
            )}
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
          Timbrar nota de crédito
        </button>
      </div>
    </div>
  );
}
