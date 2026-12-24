import { describirRetenciones, ETIQUETA_IVA } from "@/lib/cfdi/impuestos";
import type { FacturaDetalle } from "../types";

const formatoMoneda = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

/** Conceptos de un comprobante, solo lectura. */
export function ConceptosTabla({ conceptos }: { conceptos: FacturaDetalle["conceptos"] }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-line">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line bg-cloud/40 text-left text-xs font-semibold uppercase tracking-wide text-muted">
            <th className="px-4 py-2.5">Concepto</th>
            <th className="px-4 py-2.5 text-right">Cantidad</th>
            <th className="px-4 py-2.5 text-center">IVA</th>
            <th className="px-4 py-2.5 text-right">Importe</th>
          </tr>
        </thead>
        <tbody>
          {conceptos.map((c, i) => (
            <tr key={i} className="border-b border-line/60 last:border-0 hover:bg-cloud/30">
              <td className="px-4 py-3">
                <p className="font-medium text-ink">{c.descripcion}</p>
                <p className="text-xs text-muted">
                  {[c.identificacion, c.claveProdServ, c.claveUnidad, describirRetenciones(c)]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </td>
              <td className="px-4 py-3 text-right text-ink-soft">{c.cantidad}</td>
              <td className="px-4 py-3 text-center text-ink-soft">{ETIQUETA_IVA[c.iva]}</td>
              <td className="px-4 py-3 text-right font-medium text-ink">{formatoMoneda.format(c.importe)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
