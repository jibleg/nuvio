const aCentavos = (valor: number) => Math.round(valor * 100);

/**
 * Reparte lo recibido entre las facturas en el orden dado, liquidando cada una
 * antes de pasar a la siguiente. Devuelve el abono por factura (solo las que
 * alcanzan algo) y lo que sobró después de liquidarlas todas.
 */
export function repartirPago(
  facturas: { id: number; saldo: number }[],
  monto: number,
): { abonos: Map<number, number>; sobrante: number } {
  let resto = Math.max(0, aCentavos(monto));
  const abonos = new Map<number, number>();
  for (const f of facturas) {
    if (resto === 0) break;
    const abono = Math.min(resto, aCentavos(f.saldo));
    if (abono <= 0) continue;
    abonos.set(f.id, abono / 100);
    resto -= abono;
  }
  return { abonos, sobrante: resto / 100 };
}
