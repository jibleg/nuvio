"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, AlertTriangle, Loader2, Trash2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { ROUTES } from "@/config/routes";
import { eliminarBorradorAction } from "../actions";

/** Confirmación para eliminar un borrador (prefactura). */
export function EliminarBorradorModal({
  open,
  idFactura,
  onClose,
  destino = ROUTES.facturar,
}: {
  open: boolean;
  idFactura: number;
  onClose: () => void;
  /** A dónde ir después; por defecto, la bandeja de prefacturas. */
  destino?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <Modal open={open} onClose={onClose} title="Eliminar borrador" size="sm">
      <div className="space-y-5">
        <div className="flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/10 px-3.5 py-3">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
          <p className="text-sm text-ink">Esto elimina el borrador y sus conceptos. Esta acción no se puede deshacer.</p>
        </div>

        {error && (
          <p className="flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-3.5 py-2.5 text-sm font-medium text-red-500">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </p>
        )}

        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={isPending}
            onClick={() =>
              startTransition(async () => {
                const result = await eliminarBorradorAction(idFactura);
                if (result?.error) {
                  setError(result.error);
                  return;
                }
                onClose();
                router.push(destino);
                router.refresh();
              })
            }
            className="inline-flex items-center gap-2 rounded-full bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-glow transition-colors hover:bg-red-700 disabled:opacity-70"
          >
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
            Sí, eliminar
          </button>
          <button type="button" onClick={onClose} className="rounded-full px-4 py-2.5 text-sm font-medium text-ink-soft transition-colors hover:text-brand-600">
            Cancelar
          </button>
        </div>
      </div>
    </Modal>
  );
}
