import { z } from "zod";
import { TASAS_RETENCION_ISR, TASAS_RETENCION_IVA, TRATAMIENTOS_IVA } from "./impuestos";

const tasaDe = (tasas: readonly number[]) =>
  z
    .number()
    .refine((v) => tasas.includes(v), "Tasa de retención no válida")
    .nullable()
    .default(null);

/**
 * Campos de impuestos de un concepto o producto. `iva` es obligatorio a
 * propósito: una pantalla abierta desde antes de esta versión no lo envía, y
 * suponerle 16% timbraría mal. La combinación se valida con `errorImpuestos`.
 */
export const impuestosShape = {
  iva: z.enum(TRATAMIENTOS_IVA, "Indica el IVA; recarga la página si no ves la opción"),
  retencionIva: tasaDe(TASAS_RETENCION_IVA),
  retencionIsr: tasaDe(TASAS_RETENCION_ISR),
};
