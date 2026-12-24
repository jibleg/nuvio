import { z } from "zod";
import { errorImpuestos, type ImpuestosConcepto } from "@/lib/cfdi/impuestos";
import { impuestosShape } from "@/lib/cfdi/impuestos-schema";

const idRequerido = (mensaje: string) =>
  z
    .union([z.string(), z.number()])
    .transform((v) => Number(v))
    .refine((v) => Number.isInteger(v) && v > 0, mensaje);

/** Código interno / SKU: opcional, sin espacios, mismo largo que NoIdentificacion del CFDI. */
const codigoField = z
  .string()
  .trim()
  .toUpperCase()
  .max(20, "Máximo 20 caracteres")
  .refine((v) => !/\s/.test(v), "Sin espacios")
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .default(null);

const productoBase = z.object({
  tipo: z.enum(["producto", "servicio"]),
  codigo: codigoField,
  descripcion: z.string().trim().min(1, "Requerido").max(1000, "Máximo 1000 caracteres"),
  idServicio: idRequerido("Selecciona una clave de producto/servicio"),
  idUnidad: idRequerido("Selecciona una clave de unidad"),
  precio: z
    .union([z.string(), z.number()])
    .transform((v) => Number(v))
    .refine((v) => Number.isFinite(v) && v > 0, "Precio mayor a 0"),
  ...impuestosShape,
});

const impuestosValidos = (p: ImpuestosConcepto) => errorImpuestos(p) === null;
const IMPUESTOS_INVALIDOS = "Las retenciones no corresponden con el IVA elegido";

export const productoFormSchema = productoBase.refine(impuestosValidos, IMPUESTOS_INVALIDOS);
export type ProductoFormInput = z.input<typeof productoFormSchema>;

export const updateProductoSchema = productoBase
  .extend({ activo: z.boolean() })
  .refine(impuestosValidos, IMPUESTOS_INVALIDOS);
export type UpdateProductoInput = z.input<typeof updateProductoSchema>;
