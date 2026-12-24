import { z } from "zod";

/**
 * Importación de catálogos desde Excel. El archivo se lee en el navegador
 * (`ImportarExcelModal`) y al servidor solo llegan filas de texto; ahí se
 * validan con las mismas reglas que la captura a mano.
 */

export const MAX_FILAS_IMPORTACION = 2000;

export type ColumnaImportacion = {
  clave: string;
  titulo: string;
  requerida?: boolean;
  /** Qué poner en la columna; va en la hoja de instrucciones de la plantilla. */
  ayuda: string;
  ejemplo: string;
};

/** `fila` es el número de renglón en Excel, para que el usuario lo encuentre. */
export type FilaImportacion = { fila: number; valores: Record<string, string> };

export type AvisoFila = { fila: number; motivo: string };

export type RevisionImportacion = {
  /** Registros listos para crearse (o ya creados, si se confirmó). */
  nuevos: number;
  /** Ya existen, en el catálogo o más arriba en el archivo: no se tocan. */
  omitidos: AvisoFila[];
  errores: AvisoFila[];
};

export type ImportacionResult = { ok: true; revision: RevisionImportacion } | { ok: false; error: string };

export const filasImportacionSchema = z
  .array(z.object({ fila: z.number().int().positive(), valores: z.record(z.string().max(40), z.string().max(2000)) }))
  .min(1)
  .max(MAX_FILAS_IMPORTACION);

/** "Código  Postal *" → "codigopostal": acepta acentos, mayúsculas y espacios distintos. */
export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

/** Excel quita los ceros a la izquierda de las claves: "1010101" → "01010101". */
export function conCeros(valor: string, largo: number): string {
  return /^\d+$/.test(valor) ? valor.padStart(largo, "0") : valor;
}

/** El primer problema de una fila, con el nombre de su columna. */
export function motivoZod(error: z.ZodError, columnas: ColumnaImportacion[], alias: Record<string, string> = {}): string {
  const { path, message } = error.issues[0];
  const campo = String(path[0] ?? "");
  const titulo = columnas.find((c) => c.clave === (alias[campo] ?? campo))?.titulo;
  return titulo ? `${titulo}: ${message}` : message;
}
