import { z } from "zod";
import { LARGO_FOLIO_VENTA } from "@/lib/cfdi/global";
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

const observacion = z
  .string()
  .trim()
  .max(500)
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .default(null);

export const borradorFormSchema = z.object({
  idEmpresaEmisora: idRequerido("Selecciona la empresa emisora"),
  idContactoFacturacion: idRequerido("Selecciona el cliente"),
  idUso: idRequerido("Selecciona el uso de CFDI"),
  idFormaPago: idRequerido("Selecciona la forma de pago"),
  idMetodo: idRequerido("Selecciona el método de pago"),
  idMoneda: idRequerido("Selecciona la moneda"),
  observacion,
  conceptos: z.array(conceptoSchema).min(1, "Agrega al menos un concepto"),
});
export type BorradorFormInput = z.input<typeof borradorFormSchema>;

/** Tope de renglones por comprobante: más vale el corte del día que miles de tickets sueltos. */
const MAX_VENTAS = 1000;
const importePositivo = z.number().finite().positive("Los importes deben ser mayores a cero.").max(999_999_999);

export const notaCreditoSchema = z.object({
  idFactura: z.number().int().positive(),
  tipoRelacion: z.enum(["01", "03"]),
  idFormaPago: z.number("Selecciona la forma de pago.").int().positive("Selecciona la forma de pago."),
  observacion,
  contenido: z.discriminatedUnion("modo", [
    z.object({
      modo: z.literal("monto"),
      monto: importePositivo,
      concepto: z.string().trim().min(1, "Describe el descuento o ajuste.").max(1000),
    }),
    z.object({
      modo: z.literal("conceptos"),
      partidas: z
        .array(z.object({ indice: z.number().int().min(0), cantidad: z.number().int().positive() }))
        .min(1, "Elige al menos un concepto.")
        .refine((p) => new Set(p.map((x) => x.indice)).size === p.length, "Hay conceptos repetidos."),
    }),
  ]),
});
export type NotaCreditoInput = z.input<typeof notaCreditoSchema>;

export const facturaGlobalSchema = z.object({
  idEmpresaEmisora: z.number().int().positive("Selecciona la empresa emisora."),
  idFormaPago: z.number().int().positive("Selecciona la forma de pago."),
  observacion,
  global: z.object({ periodicidad: z.string(), meses: z.string(), anio: z.number().int() }),
  incluyeIva: z.boolean(),
  ventas: z
    .array(
      z.object({
        folio: z
          .string()
          .trim()
          .min(1, "Cada venta necesita su folio.")
          .max(LARGO_FOLIO_VENTA, `El folio de cada venta admite hasta ${LARGO_FOLIO_VENTA} caracteres.`),
        importe: importePositivo,
        iva: impuestosShape.iva,
      }),
    )
    .min(1, "Agrega al menos una venta.")
    .max(MAX_VENTAS, `Una factura global admite hasta ${MAX_VENTAS} ventas; agrupa por corte.`),
});
export type FacturaGlobalInput = z.input<typeof facturaGlobalSchema>;

export const programacionCancelacionesSchema = z.object({
  activo: z.boolean(),
  hora: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Indica una hora válida."),
  dias: z
    .array(z.number().int().min(0).max(6))
    .min(1, "Elige al menos un día.")
    .transform((dias) => [...new Set(dias)].sort()),
});
export type ProgramacionCancelacionesInput = z.input<typeof programacionCancelacionesSchema>;
