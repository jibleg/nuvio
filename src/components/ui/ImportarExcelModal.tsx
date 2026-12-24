"use client";

import { useRef, useState, useTransition } from "react";
import { AlertCircle, CheckCircle2, Download, FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import {
  MAX_FILAS_IMPORTACION,
  normalizar,
  type AvisoFila,
  type ColumnaImportacion,
  type FilaImportacion,
  type ImportacionResult,
  type RevisionImportacion,
} from "@/lib/importacion";
import { notifySuccess } from "@/lib/toast";

const MAX_BYTES = 5 * 1024 * 1024;
/** La plantilla trae el encabezado en el renglón 1; se tolera un título arriba. */
const FILAS_BUSCAR_ENCABEZADO = 10;

type Celda = string | number | boolean | Date | null | undefined;

function aTexto(celda: Celda): string {
  if (celda === null || celda === undefined) return "";
  return (celda instanceof Date ? celda.toISOString().slice(0, 10) : String(celda)).trim();
}

/** Convierte la hoja en filas con nombre, o explica por qué no se puede. */
function interpretar(hoja: Celda[][], columnas: ColumnaImportacion[]): FilaImportacion[] | string {
  const requeridas = columnas.filter((c) => c.requerida);
  const indiceDe = (fila: Celda[], c: ColumnaImportacion) =>
    fila.findIndex((celda) => normalizar(aTexto(celda)) === normalizar(c.titulo));

  const encabezado = hoja
    .slice(0, FILAS_BUSCAR_ENCABEZADO)
    .findIndex((fila) => requeridas.every((c) => indiceDe(fila, c) >= 0));
  if (encabezado < 0) {
    return `No se encontraron las columnas obligatorias: ${requeridas.map((c) => c.titulo).join(", ")}. Usa la plantilla.`;
  }

  const posiciones = columnas.map((c) => ({ clave: c.clave, indice: indiceDe(hoja[encabezado], c) }));
  const filas = hoja
    .slice(encabezado + 1)
    .map((celdas, i) => ({
      fila: encabezado + i + 2,
      valores: Object.fromEntries(
        posiciones.filter((p) => p.indice >= 0).map((p) => [p.clave, aTexto(celdas[p.indice])]),
      ),
    }))
    .filter((f) => Object.values(f.valores).some((v) => v !== ""));

  if (filas.length === 0) return "El archivo no tiene registros debajo del encabezado.";
  if (filas.length > MAX_FILAS_IMPORTACION) {
    return `El archivo tiene ${filas.length} registros; el máximo por archivo es ${MAX_FILAS_IMPORTACION}.`;
  }
  return filas;
}

/** Importa un catálogo desde Excel en dos pasos: revisar el archivo y confirmar. */
export function ImportarExcelModal({
  titulo,
  plantilla,
  columnas,
  importar,
  onClose,
  onImportado,
}: {
  titulo: string;
  /** Nombre del archivo de plantilla, sin extensión. */
  plantilla: string;
  columnas: ColumnaImportacion[];
  /** Con `confirmar: false` solo revisa; con `true` crea los registros válidos. */
  importar: (filas: FilaImportacion[], confirmar: boolean) => Promise<ImportacionResult>;
  onClose: () => void;
  onImportado: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [archivo, setArchivo] = useState<{ nombre: string; filas: FilaImportacion[] } | null>(null);
  const [revision, setRevision] = useState<RevisionImportacion | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function descargarPlantilla() {
    startTransition(async () => {
      const { default: writeExcelFile } = await import("write-excel-file/browser");
      const negrita = (value: string) => ({ value, fontWeight: "bold" as const });
      await writeExcelFile([
        {
          sheet: "Datos",
          data: [columnas.map((c) => negrita(c.requerida ? `${c.titulo} *` : c.titulo))],
          columns: columnas.map((c) => ({ width: Math.max(16, c.titulo.length + 4) })),
        },
        {
          sheet: "Instrucciones",
          data: [
            ["Columna", "Obligatoria", "Qué poner", "Ejemplo"].map(negrita),
            ...columnas.map((c) => [c.titulo, c.requerida ? "Sí" : "No", c.ayuda, c.ejemplo]),
          ],
          columns: [{ width: 24 }, { width: 12 }, { width: 70 }, { width: 34 }],
        },
      ]).toFile(`${plantilla}.xlsx`);
    });
  }

  function leer(file: File | undefined) {
    if (!file) return;
    setError(null);
    setRevision(null);
    setArchivo(null);
    if (!/\.xlsx$/i.test(file.name)) return setError("Sube un archivo de Excel .xlsx. Si es .xls o .csv, guárdalo como .xlsx.");
    if (file.size > MAX_BYTES) return setError("El archivo pesa más de 5 MB.");

    startTransition(async () => {
      let hoja: Celda[][];
      try {
        const { readSheet } = await import("read-excel-file/browser");
        hoja = (await readSheet(file)) as Celda[][];
      } catch {
        return setError("No se pudo leer el archivo. Ábrelo en Excel y guárdalo de nuevo como .xlsx.");
      }
      const filas = interpretar(hoja, columnas);
      if (typeof filas === "string") return setError(filas);
      await enviar({ nombre: file.name, filas }, false);
    });
  }

  async function enviar(datos: { nombre: string; filas: FilaImportacion[] }, confirmar: boolean) {
    setError(null);
    try {
      const r = await importar(datos.filas, confirmar);
      if (!r.ok) return setError(r.error);
      if (confirmar) {
        notifySuccess(`Registros importados: ${r.revision.nuevos}.`);
        onImportado();
        return;
      }
      setArchivo(datos);
      setRevision(r.revision);
    } catch {
      setError("No se pudo completar la importación. Revisa tu conexión e inténtalo de nuevo.");
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={titulo}
      description="Sube tu lista, revisa el resultado y confirma. Nada se guarda hasta que confirmes."
      size="lg"
      closeOnOverlayClick={false}
    >
      <div className="space-y-4">
        <div className="flex flex-col gap-3 rounded-xl border border-line bg-cloud/40 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-ink-soft">
            Llena la plantilla: trae una hoja con las instrucciones de cada columna.
          </p>
          <button
            type="button"
            onClick={descargarPlantilla}
            disabled={isPending}
            className="inline-flex shrink-0 items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink-soft transition-colors hover:border-brand-300 hover:text-brand-700 disabled:opacity-60 dark:hover:text-brand-300"
          >
            <Download className="h-4 w-4" />
            Descargar plantilla
          </button>
        </div>

        <button
          type="button"
          disabled={isPending}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            leer(e.dataTransfer.files[0]);
          }}
          className="flex w-full flex-col items-center gap-2 rounded-2xl border border-dashed border-line bg-surface px-4 py-7 text-sm text-muted transition-colors hover:border-brand-300 disabled:opacity-60"
        >
          {isPending ? (
            <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
          ) : (
            <FileSpreadsheet className="h-6 w-6 text-brand-600" />
          )}
          <span className="font-semibold text-ink">
            {archivo ? archivo.nombre : "Arrastra tu archivo aquí o haz clic para elegirlo"}
          </span>
          <span>{archivo ? "Haz clic para cambiarlo" : `Excel .xlsx, hasta ${MAX_FILAS_IMPORTACION} registros`}</span>
        </button>
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx"
          aria-label="Archivo de Excel"
          className="hidden"
          onChange={(e) => {
            leer(e.target.files?.[0]);
            // Permite volver a elegir el mismo archivo ya corregido.
            e.target.value = "";
          }}
        />

        {revision && (
          <div className="space-y-3">
            <p className="flex items-center gap-2 text-sm font-semibold text-ink">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              Listos para importar: {revision.nuevos}
            </p>
            <Avisos titulo="Con error (no se importarán)" avisos={revision.errores} tono="text-red-500" />
            <Avisos titulo="Ya existen (se omiten)" avisos={revision.omitidos} tono="text-muted" />
          </div>
        )}

        {error && (
          <p className="flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-3.5 py-2.5 text-sm font-medium text-red-500">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </p>
        )}

        <div className="flex items-center gap-3 border-t border-line pt-4">
          <button
            type="button"
            disabled={isPending || !archivo || !revision || revision.nuevos === 0}
            onClick={() => archivo && startTransition(() => enviar(archivo, true))}
            className="inline-flex items-center gap-2 rounded-full bg-brand-700 px-5 py-2.5 text-sm font-semibold text-white shadow-glow transition-colors hover:bg-brand-800 disabled:opacity-60 dark:bg-brand-600 dark:text-brand-950 dark:hover:bg-brand-500"
          >
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            Importar{revision && revision.nuevos > 0 ? ` ${revision.nuevos}` : ""}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-4 py-2.5 text-sm font-medium text-ink-soft transition-colors hover:text-brand-600"
          >
            Cancelar
          </button>
        </div>
      </div>
    </Modal>
  );
}

function Avisos({ titulo, avisos, tono }: { titulo: string; avisos: AvisoFila[]; tono: string }) {
  if (avisos.length === 0) return null;
  return (
    <div className="rounded-xl border border-line">
      <p className={`border-b border-line px-3.5 py-2 text-sm font-semibold ${tono}`}>
        {titulo}: {avisos.length}
      </p>
      <ul className="max-h-40 divide-y divide-line/60 overflow-y-auto text-sm">
        {avisos.map((a) => (
          <li key={a.fila} className="flex gap-3 px-3.5 py-1.5 text-ink-soft">
            <span className="w-16 shrink-0 tabular-nums text-muted">Fila {a.fila}</span>
            <span>{a.motivo}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
