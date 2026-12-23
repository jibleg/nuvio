"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { AlertCircle, CheckCircle2, ImageIcon, ImageUp, Loader2, Upload } from "lucide-react";
import { getLogoDetalleAction, subirLogoAction } from "../actions";
import { validarLogo } from "../logo-reglas";
import type { LogoDetalle } from "../types";

const labelClass = "mb-1.5 block text-sm font-semibold text-ink-soft";

/**
 * Logo del emisor para el hero de la representación impresa (PDF) de
 * facturas y complementos de pago. Igual que el CSD, se sube aparte de los
 * datos fiscales: cambiar el logo no debe obligar a re-capturar nada más.
 *
 * No usa `<form>` propio: vive dentro del `<form>` de SucursalForm, y un
 * `<form>` anidado es HTML inválido (ver el mismo razonamiento en
 * `@/features/csd/components/CsdUploader.tsx`). El archivo se elige en una
 * zona que acepta arrastrar y soltar o clic (input oculto dentro de un
 * `<label>`), se guarda en estado y la subida se dispara con el botón.
 */
export function LogoUploader({ idEmpresa }: { idEmpresa: number }) {
  const [detalle, setDetalle] = useState<LogoDetalle | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState(false);
  const [isPending, startTransition] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [arrastrando, setArrastrando] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Libera la URL de la vista previa anterior al cambiar de archivo.
  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  useEffect(() => {
    let vivo = true;
    setCargando(true);
    getLogoDetalleAction(idEmpresa).then((d) => {
      if (vivo) {
        setDetalle(d);
        setCargando(false);
      }
    });
    return () => {
      vivo = false;
    };
  }, [idEmpresa]);

  const cacheBuster = useRef(0);

  const elegir = (file: File | undefined) => {
    setExito(false);
    if (!file) return;
    const invalido = validarLogo(file);
    setError(invalido);
    setArchivo(invalido ? null : file);
    setPreviewUrl(invalido ? null : URL.createObjectURL(file));
  };

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    elegir(e.target.files?.[0]);
    // Permite volver a elegir el mismo archivo tras un error.
    e.target.value = "";
  };

  const onDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setArrastrando(false);
    if (!isPending) elegir(e.dataTransfer.files[0]);
  };

  const onSubir = () => {
    setError(null);
    setExito(false);

    if (!archivo) {
      setError("Selecciona una imagen.");
      return;
    }
    const invalido = validarLogo(archivo);
    if (invalido) {
      setError(invalido);
      return;
    }

    const formData = new FormData();
    formData.set("logo", archivo);

    startTransition(async () => {
      let result: Awaited<ReturnType<typeof subirLogoAction>>;
      try {
        result = await subirLogoAction(idEmpresa, formData);
      } catch {
        // Red caída o rechazo del servidor (p. ej. tope de tamaño): aviso en el
        // formulario en vez de tumbar la página con el error genérico.
        setError("No se pudo subir el logo. Intenta de nuevo con una imagen más ligera.");
        return;
      }
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setExito(true);
      setArchivo(null);
      setPreviewUrl(null);
      cacheBuster.current += 1;
      const actualizado = await getLogoDetalleAction(idEmpresa);
      setDetalle(actualizado);
    });
  };

  const urlLogoActual = detalle?.tieneLogo
    ? `/administracion/sucursales/${idEmpresa}/logo?v=${cacheBuster.current}`
    : null;

  return (
    <div className="rounded-2xl border border-line bg-surface p-5 shadow-soft">
      <div className="flex items-start gap-2">
        <ImageIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" />
        <div>
          <span className={labelClass}>Logo</span>
          <p className="text-xs text-muted">
            Aparece en el encabezado de las facturas y complementos de pago que emita esta empresa.
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-start gap-4 border-t border-line pt-4">
        <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-cloud/50">
          {previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previewUrl} alt="Vista previa del logo" className="h-full w-full object-contain" />
          ) : cargando ? (
            <Loader2 className="h-4 w-4 animate-spin text-muted" />
          ) : urlLogoActual ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={urlLogoActual} alt="Logo actual" className="h-full w-full object-contain" />
          ) : (
            <ImageIcon className="h-5 w-5 text-muted" />
          )}
        </div>

        <div className="flex-1 space-y-3">
          <label
            onDragEnter={(e) => {
              e.preventDefault();
              if (!isPending) setArrastrando(true);
            }}
            onDragOver={(e) => e.preventDefault()}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setArrastrando(false);
            }}
            onDrop={onDrop}
            className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border-2 border-dashed px-4 py-5 text-center transition-colors focus-within:ring-4 focus-within:ring-brand-400/20 ${
              arrastrando
                ? "border-brand-400 bg-brand-500/10"
                : "border-line bg-cloud/40 hover:border-brand-300 hover:bg-cloud"
            } ${isPending ? "pointer-events-none opacity-60" : ""}`}
          >
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg"
              disabled={isPending}
              onChange={onFileChange}
              className="sr-only"
            />
            <ImageUp className={`h-6 w-6 ${arrastrando ? "text-brand-600" : "text-muted"}`} />
            <span className="text-sm font-semibold text-ink">
              {arrastrando ? "Suelta la imagen aquí" : archivo ? archivo.name : "Arrastra tu logo aquí"}
            </span>
            <span className="text-xs text-muted">
              {archivo && !arrastrando ? (
                <>
                  {(archivo.size / 1024).toFixed(0)} KB ·{" "}
                  <span className="font-semibold text-brand-700 dark:text-brand-300">cambiar</span>
                </>
              ) : (
                <>
                  o <span className="font-semibold text-brand-700 dark:text-brand-300">haz clic para elegirlo</span> · PNG o JPG, máx. 2 MB
                </>
              )}
            </span>
          </label>

          {error && (
            <p className="flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-3.5 py-2.5 text-sm font-medium text-red-500">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </p>
          )}
          {exito && (
            <p className="flex items-center gap-2 text-sm font-medium text-emerald-600">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              Logo guardado correctamente.
            </p>
          )}

          <button
            type="button"
            onClick={onSubir}
            disabled={isPending || !archivo}
            className="inline-flex items-center gap-2 rounded-full bg-brand-700 px-4 py-2 text-sm font-semibold text-white shadow-glow transition-colors hover:bg-brand-800 disabled:opacity-70 dark:bg-brand-600 dark:text-brand-950 dark:hover:bg-brand-500"
          >
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {isPending ? "Subiendo…" : detalle?.tieneLogo ? "Reemplazar logo" : "Subir logo"}
          </button>
        </div>
      </div>
    </div>
  );
}
