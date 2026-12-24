"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { AlertCircle, BellRing, Landmark, Loader2, Send } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { notifySuccess } from "@/lib/toast";
import { enviarRecordatorioPagoAction, getDatosRecordatorioAction } from "../actions";
import type { DatosRecordatorio } from "../types";
import { parsearCorreos } from "./EnviarCorreoModal";

const inputClass =
  "w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink outline-none transition-all placeholder:text-muted focus:border-brand-400 focus:ring-4 focus:ring-brand-400/20";
const labelClass = "mb-1.5 block text-sm font-semibold text-ink-soft";
const formatoMoneda = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

export function RecordatorioPagoModal({
  open,
  idFactura,
  onClose,
}: {
  open: boolean;
  idFactura: number;
  onClose: () => void;
}) {
  const [datos, setDatos] = useState<DatosRecordatorio | null>(null);
  const [cargando, setCargando] = useState(false);
  const [correo, setCorreo] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const { partes, validos, hayInvalidos } = useMemo(() => parsearCorreos(correo), [correo]);
  const puedeEnviar = !cargando && datos !== null && partes.length > 0 && !hayInvalidos;

  useEffect(() => {
    if (!open) return;
    let vigente = true;
    setError(null);
    setMensaje("");
    setDatos(null);
    setCargando(true);
    getDatosRecordatorioAction(idFactura).then((d) => {
      if (!vigente) return;
      setDatos(d);
      setCorreo(d?.email ?? "");
      setCargando(false);
      if (!d) setError("No se encontró la factura.");
    });
    return () => {
      vigente = false;
    };
  }, [open, idFactura]);

  function enviar() {
    if (!puedeEnviar) return;
    setError(null);
    startTransition(async () => {
      const result = await enviarRecordatorioPagoAction(idFactura, validos, mensaje);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onClose();
      notifySuccess("Recordatorio de pago enviado.");
    });
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Enviar recordatorio de pago"
      size="sm"
      hero={
        <div className="bg-linear-to-br from-brand-600 to-brand-800 px-6 py-7">
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/25">
              <BellRing className="h-5 w-5 text-white" />
            </span>
            <div className="min-w-0 pr-10">
              <p className="font-display text-lg font-bold text-white">Recordatorio de pago</p>
              <p className="mt-0.5 text-sm text-white/75">
                {datos?.saldo != null ? `Saldo pendiente: ${formatoMoneda.format(datos.saldo)}` : "Se adjunta la factura"}
              </p>
            </div>
          </div>
          <div className="mt-5 h-1 rounded-full bg-aurora-400/70" />
        </div>
      }
    >
      <div className="space-y-4">
        <label className="block">
          <span className={labelClass}>Correo del cliente</span>
          <input
            type="text"
            className={inputClass}
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            placeholder={cargando ? "Cargando…" : "correo@cliente.com, otro@cliente.com"}
            disabled={cargando}
          />
          {hayInvalidos && (
            <span className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-500">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              Revisa los correos capturados — alguno no es válido.
            </span>
          )}
        </label>

        <label className="block">
          <span className={labelClass}>
            Mensaje <span className="font-normal text-muted">(opcional)</span>
          </span>
          <textarea
            className={inputClass}
            rows={3}
            maxLength={500}
            value={mensaje}
            onChange={(e) => setMensaje(e.target.value)}
            placeholder="Ej. Agradecemos tu pago antes del viernes."
          />
        </label>

        {datos && (
          <div className="flex items-start gap-2.5 rounded-xl border border-line bg-cloud/40 px-3.5 py-3 text-sm">
            <Landmark className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
            {datos.cuenta ? (
              <p className="text-ink">
                Incluye tu cuenta {datos.cuenta.banco}, CLABE <span className="font-mono">{datos.cuenta.clabe}</span>.
              </p>
            ) : (
              <p className="text-muted">
                Se enviará sin datos bancarios. Captúralos en Administración › Sucursales, pestaña Cobro.
              </p>
            )}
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
            disabled={isPending || !puedeEnviar}
            onClick={enviar}
            className="inline-flex items-center gap-2 rounded-full bg-brand-700 px-5 py-2.5 text-sm font-semibold text-white shadow-glow transition-colors hover:bg-brand-800 disabled:opacity-70 dark:bg-brand-600 dark:text-brand-950 dark:hover:bg-brand-500"
          >
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Enviar recordatorio
          </button>
          <button type="button" onClick={onClose} className="rounded-full px-4 py-2.5 text-sm font-medium text-ink-soft transition-colors hover:text-brand-600">
            Cerrar
          </button>
        </div>
      </div>
    </Modal>
  );
}
