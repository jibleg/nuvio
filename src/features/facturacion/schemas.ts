import { z } from "zod";
import { errorImpuestos } from "@/lib/cfdi/impuestos";
import { impuestosShape } from "@/lib/cfdi/impuestos-schema";

const idRequerido = (mensaje: string) =>
  z
    .union([z.string(), z.number()])
    .transform((v) => Number(v))
    .refine((v) => Number.isInteger(v) && v > 0, mensaje);

const conceptoSchema = z
  .object({
  idServicio: idRequerido("Selecciona una clave de producto/servicio"),
  claveProdServ: z.string().trim().default(""),
  idUnidad: idRequerido("Selecciona una unidad"),
  claveUnidad: z.string().trim().default(""),
  descripcion: z.string().trim().min(1, "Requerido").max(1500),
  cantidad: z
    .union([z.string(), z.number()])
    .transform((v) => Number(v))
    .refine((v) => Number.isInteger(v) && v > 0, "Cantidad entera mayor a 0"),
  valorUnitario: z
    .union([z.string(), z.number()])
    .transform((v) => Number(v))
    .refine((v) => Number.isFinite(v) && v > 0, "Precio mayor a 0"),
  ...impuestosShape,
  })
  .superRefine((c, ctx) => {
    const message = errorImpuestos(c);
    if (message) ctx.addIssue({ code: "custom", message });
  });

export const borradorFormSchema = z.object({
  idEmpresaEmisora: idRequerido("Selecciona la empresa emisora"),
  idContactoFacturacion: idRequerido("Selecciona el cliente"),
  idUso: idRequerido("Selecciona el uso de CFDI"),
  idFormaPago: idRequerido("Selecciona la forma de pago"),
  idMetodo: idRequerido("Selecciona el método de pago"),
  idMoneda: idRequerido("Selecciona la moneda"),
  observacion: z
    .string()
    .trim()
    .max(500)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .default(null),
  conceptos: z.array(conceptoSchema).min(1, "Agrega al menos un concepto"),
});
export type BorradorFormInput = z.input<typeof borradorFormSchema>;

export const programacionCancelacionesSchema = z.object({
  activo: z.boolean(),
  hora: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Indica una hora válida."),
  dias: z
    .array(z.number().int().min(0).max(6))
    .min(1, "Elige al menos un día.")
    .transform((dias) => [...new Set(dias)].sort()),
});
export type ProgramacionCancelacionesInput = z.input<typeof programacionCancelacionesSchema>;
