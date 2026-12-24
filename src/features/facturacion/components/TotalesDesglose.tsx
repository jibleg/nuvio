import { ETIQUETA_IVA, totalesFactura, type ImpuestosConcepto } from "@/lib/cfdi/impuestos";

const formatoMoneda = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

/** Subtotal, impuestos y total de una factura, tal como los declara su CFDI. */
export function TotalesDesglose({ conceptos }: { conceptos: (ImpuestosConcepto & { importe: number })[] }) {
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
    <dl className="mt-4 ml-auto w-fit space-y-1 text-sm">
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
