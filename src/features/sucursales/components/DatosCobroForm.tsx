"use client";

import { useEffect, useState, useTransition, type KeyboardEvent } from "react";
import { AlertCircle, Banknote, Loader2, Save } from "lucide-react";
import { notifySuccess } from "@/lib/toast";
import { getDatosCobroAction, guardarDatosCobroAction } from "../actions";

const inputClass =
  "w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink outline-none transition-all placeholder:text-muted focus:border-brand-400 focus:ring-4 focus:ring-brand-400/20";
const labelClass = "mb-1.5 block text-sm font-semibold text-ink-soft";

/**
 * Cuenta donde la empresa recibe transferencias, para los recordatorios de
 * pago. Se guarda por su cuenta y sin `<form>` propio: vive dentro del
 * formulario de la sucursal, y anidar formularios es HTML inválido.
 */
export function DatosCobroForm({ idEmpresa }: { idEmpresa: number }) {
  const [banco, setBanco] = useState("");
  const [clabe, setClabe] = useState("");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    getDatosCobroAction(idEmpresa).then((datos) => {
      setBanco(datos?.banco ?? "");
      setClabe(datos?.clabe ?? "");
      setCargando(false);
    });
  }, [idEmpresa]);

  const guardar = () => {
    setError(null);
    startTransition(async () => {
      const result = await guardarDatosCobroAction(idEmpresa, { banco, clabe });
      if (result?.error) {
        setError(result.error);
        return;
      }
      notifySuccess("Datos de cobro guardados.");
    });
  };

  // Enter guardaría la sucursal completa (formulario padre) y cerraría el modal.
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    if (!isPending && !cargando) guardar();
  };

  return (
    <div className="rounded-2xl border border-line bg-surface p-5 shadow-soft">
      <div className="flex items-start gap-2">
        <Banknote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" />
        <div>
          <span className={labelClass}>Cuenta para recibir pagos</span>
          <p className="text-xs text-muted">
            Se incluye en los recordatorios de pago que envías a tus clientes, a nombre de la razón social de esta
            empresa.
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
        <label>
          <span className={labelClass}>Banco</span>
          <input
            className={inputClass}
            value={banco}
            onChange={(e) => setBanco(e.target.value)}
            onKeyDown={onKeyDown}
            disabled={cargando}
            maxLength={60}
            placeholder="Ej. BBVA"
          />
        </label>
        <label>
          <span className={labelClass}>CLABE interbancaria</span>
          <input
            className={inputClass}
            value={clabe}
            onChange={(e) => setClabe(e.target.value)}
            onKeyDown={onKeyDown}
            disabled={cargando}
            inputMode="numeric"
            maxLength={24}
            placeholder="18 dígitos"
          />
        </label>
      </div>

      {error && (
        <p className="mt-4 flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-3.5 py-2.5 text-sm font-medium text-red-500">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={guardar}
        disabled={isPending || cargando}
        className="mt-4 inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-brand-300 hover:text-brand-700 disabled:opacity-60 dark:hover:text-brand-300"
      >
        {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
        Guardar cuenta
      </button>
    </div>
  );
}
