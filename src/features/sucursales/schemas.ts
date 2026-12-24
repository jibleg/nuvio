import { z } from "zod";
import { esClabeValida } from "./clabe";

const optionalText = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .default(null);

const optionalEmail = z
  .string()
  .trim()
  .toLowerCase()
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .refine((v) => v === null || z.email().safeParse(v).success, "Correo inválido")
  .default(null);

/** Código postal mexicano: 5 dígitos, opcional. */
const optionalCodigoPostal = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .refine((v) => v === null || /^\d{5}$/.test(v), "5 dígitos")
  .transform((v) => (v === null ? null : Number(v)))
  .default(null);

/** RFC: opcional, solo letras y números, sin guiones ni espacios (igual que en superadmin). */
const optionalRfc = z
  .string()
  .trim()
  .toUpperCase()
  .max(13, "Máximo 13 caracteres")
  .regex(/^[A-Z0-9]*$/, "Solo letras y números")
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .default(null);

const optionalIdRegimen = z
  .union([z.literal(""), z.string().regex(/^\d+$/, "Selecciona un régimen")])
  .transform((v) => (v === "" ? null : Number(v)))
  .nullable()
  .default(null);

/** Serie del CFDI: prefijo opcional de folio a nivel de empresa (`corporativo.empresas.serie`, varchar(5)). */
const optionalSerie = z
  .string()
  .trim()
  .toUpperCase()
  .max(5, "Máximo 5 caracteres")
  .regex(/^[A-Z0-9]*$/, "Solo letras y números")
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .default(null);

export const sucursalFormSchema = z
  .object({
    nombreComercial: z.string().trim().min(1, "Requerido"),
    nombreCorto: optionalText,
    /** Si es false, `razonSocialPropia`/`rfcPropio`/`idRegimen` se descartan y la sucursal hereda de la matriz. */
    usaFiscalPropio: z.boolean().default(false),
    razonSocialPropia: optionalText,
    rfcPropio: optionalRfc,
    idRegimen: optionalIdRegimen,
    serie: optionalSerie,
    calle: optionalText,
    colonia: optionalText,
    ciudad: optionalText,
    codigoPostal: optionalCodigoPostal,
    telefono: optionalText,
    email: optionalEmail,
  })
  .refine(
    (data) =>
      !data.usaFiscalPropio || (data.razonSocialPropia && data.rfcPropio && data.idRegimen && data.codigoPostal),
    {
      message:
        "Captura razón social, RFC, régimen fiscal y código postal propios, o desactiva \"Razón social propia\"",
      path: ["razonSocialPropia"],
    },
  );
export type SucursalFormInput = z.input<typeof sucursalFormSchema>;

export const updateSucursalSchema = sucursalFormSchema.and(z.object({ activo: z.boolean() }));
export type UpdateSucursalInput = z.input<typeof updateSucursalSchema>;

/** Banco y CLABE vacíos = quitar la cuenta; si se captura uno, se exige el otro. */
export const datosCobroSchema = z
  .object({
    banco: z.string().trim().max(60, "Máximo 60 caracteres"),
    clabe: z.string().transform((v) => v.replace(/\s/g, "")),
  })
  .refine((d) => (d.banco === "") === (d.clabe === ""), "Captura el banco y la CLABE, o deja ambos vacíos.")
  .refine((d) => d.clabe === "" || esClabeValida(d.clabe), "La CLABE no es válida. Revisa los 18 dígitos.");
export type DatosCobroInput = z.input<typeof datosCobroSchema>;
