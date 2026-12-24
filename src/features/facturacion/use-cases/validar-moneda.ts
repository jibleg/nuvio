import { listMonedas } from "@/lib/cfdi/catalogos";
import { CLAVE_MONEDA_MXN } from "@/lib/cfdi/types";

export const ERROR_SOLO_MXN =
  "Por ahora solo se puede facturar en pesos (MXN). Cambia la moneda y revisa que los precios estén en pesos.";

/** El XML siempre lleva `TipoCambio="1"`: otra moneda saldría con un tipo de cambio falso. */
export async function esMonedaMxn(idMoneda: number): Promise<boolean> {
  const monedas = await listMonedas();
  return monedas.some((m) => m.id === idMoneda && m.clave === CLAVE_MONEDA_MXN);
}
