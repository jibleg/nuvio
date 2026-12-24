import { ETIQUETA_IVA, totalesFactura, type ImpuestosConcepto } from "@/lib/cfdi/impuestos";

const formatoMoneda = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

/** Subtotal, impuestos y total de una factura, tal como los declara su CFDI. */
export function TotalesDesglose({
  conceptos,
  className = "mt-4 ml-auto w-fit",
}: {
  conceptos: (ImpuestosConcepto & { importe: number })[];
  /** Ancho y posición; por defecto, a la derecha bajo la tabla de conceptos. */
  className?: string;
}) {
  const t = totalesFactura(conceptos);
  const lineas: [string, number][] = [
    ["Subtotal", t.subtotal],
    ...t.traslados
      .filter((x) => x.iva !== "exento")
      .map((x): [string, number] => [`IVA ${ETIQUETA_IVA[x.iva]}`, x.importe]),
  ];
  if (t.retencionIsr > 0) lineas.push(["ISR retenido", -t.retencionIsr]);
  if (t.retencionIva > 0) lineas.push(["IVA retenido", -t.retencionIva]);

  return (
    <dl className={`space-y-1 text-sm ${className}`}>
      {lineas.map(([etiqueta, importe]) => (
        <div key={etiqueta} className="flex justify-between gap-8 text-ink-soft">
          <dt>{etiqueta}</dt>
          <dd className="tabular-nums">{formatoMoneda.format(importe)}</dd>
        </div>
      ))}
      <div className="flex justify-between gap-8 text-base font-semibold text-ink">
        <dt>Total</dt>
        <dd className="tabular-nums">{formatoMoneda.format(t.total)}</dd>
      </div>
    </dl>
  );
}
