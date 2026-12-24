"use client";

import { useState, useTransition } from "react";
import { AlertCircle, Loader2, Save } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { notifySuccess } from "@/lib/toast";
import { guardarProgramacionCancelacionesAction } from "../actions";
import type { ProgramacionCancelaciones } from "../types";

const DIAS = [
  { valor: 1, corto: "Lun", largo: "lunes" },
  { valor: 2, corto: "Mar", largo: "martes" },
  { valor: 3, corto: "Mié", largo: "miércoles" },
  { valor: 4, corto: "Jue", largo: "jueves" },
  { valor: 5, corto: "Vie", largo: "viernes" },
  { valor: 6, corto: "Sáb", largo: "sábado" },
  { valor: 0, corto: "Dom", largo: "domingo" },
];

/** Se monta al abrir, así que siempre arranca con lo que está guardado. */
export function ProgramacionCancelacionesModal({
  programacion,
  onClose,
}: {
  programacion: ProgramacionCancelaciones;
  onClose: () => void;
}) {
  const [activo, setActivo] = useState(programacion.activo);
  const [hora, setHora] = useState(programacion.hora);
  const [dias, setDias] = useState(programacion.dias);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function alternarDia(valor: number) {
    setDias((actuales) => (actuales.includes(valor) ? actuales.filter((d) => d !== valor) : [...actuales, valor]));
  }

  function guardar() {
    setError(null);
    startTransition(async () => {
      const result = await guardarProgramacionCancelacionesAction({ activo, hora, dias });
      if (result?.error) {
        setError(result.error);
        return;
      }
      notifySuccess("Horario de revisión guardado.");
      onClose();
    });
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title="Revisión automática"
      description="Consulta ante el SAT las cancelaciones en espera y actualiza su estado."
    >
      <div className="space-y-5">
        <label className="flex items-center gap-3 text-sm font-semibold text-ink">
          <input
            type="checkbox"
            checked={activo}
            onChange={(e) => setActivo(e.target.checked)}
            className="h-4 w-4 accent-brand-600"
          />
          Revisar automáticamente
        </label>

        <fieldset disabled={!activo} className="space-y-5 disabled:opacity-50">
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-ink-soft">Hora</span>
            <input
              type="time"
              value={hora}
              onChange={(e) => setHora(e.target.value)}
              className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink outline-none transition-all focus:border-brand-400 focus:ring-4 focus:ring-brand-400/20"
            />
            <span className="mt-1.5 block text-xs text-muted">Hora del centro de México.</span>
          </label>

          <div role="group" aria-label="Días de revisión">
            <span className="mb-1.5 block text-sm font-semibold text-ink-soft">Días</span>
            <div className="grid grid-cols-7 gap-1.5">
              {DIAS.map((d) => {
                const elegido = dias.includes(d.valor);
                return (
                  <button
                    key={d.valor}
                    type="button"
                    aria-label={d.largo}
                    aria-pressed={elegido}
                    onClick={() => alternarDia(d.valor)}
                    className={`rounded-lg border py-2 text-xs font-semibold transition-colors ${
                      elegido
                        ? "border-brand-700 bg-brand-700 text-white dark:border-brand-600 dark:bg-brand-600 dark:text-brand-950"
                        : "border-line text-ink-soft hover:border-brand-300"
                    }`}
                  >
                    {d.corto}
                  </button>
                );
              })}
            </div>
          </div>
        </fieldset>

        {error && (
          <p className="flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-3.5 py-2.5 text-sm font-medium text-red-500">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </p>
        )}

        <div className="flex items-center gap-3 border-t border-line pt-4">
          <button
            type="button"
            disabled={isPending}
            onClick={guardar}
            className="inline-flex items-center gap-2 rounded-full bg-brand-700 px-5 py-2.5 text-sm font-semibold text-white shadow-glow transition-colors hover:bg-brand-800 disabled:opacity-70 dark:bg-brand-600 dark:text-brand-950 dark:hover:bg-brand-500"
          >
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Guardar
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-4 py-2.5 text-sm font-medium text-ink-soft transition-colors hover:text-brand-600"
          >
            Cerrar
          </button>
        </div>
      </div>
    </Modal>
  );
}
