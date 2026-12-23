/**
 * Reglas del logo del emisor, compartidas por el uploader (aviso inmediato,
 * sin subir el archivo) y el Server Action (la validación que manda).
 * El tope debe quedar por debajo de `serverActions.bodySizeLimit` en
 * `next.config.mjs` (3 MB), que también cuenta el sobrepeso del multipart.
 */
export const TIPOS_LOGO_PERMITIDOS = new Set(["image/png", "image/jpeg"]);
export const TAMANO_MAXIMO_LOGO = 2 * 1024 * 1024;

/** Mensaje de error si el archivo no cumple; `null` si es válido. */
export function validarLogo(archivo: File): string | null {
  if (!TIPOS_LOGO_PERMITIDOS.has(archivo.type)) return "El logo debe ser una imagen PNG o JPG.";
  if (archivo.size > TAMANO_MAXIMO_LOGO) {
    const mb = (archivo.size / (1024 * 1024)).toFixed(1);
    return `El logo pesa ${mb} MB; el máximo es 2 MB. Redúcelo o exporta una versión más ligera.`;
  }
  return null;
}
