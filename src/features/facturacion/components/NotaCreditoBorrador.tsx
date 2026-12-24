"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2, Zap } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { notifySuccess } from "@/lib/toast";
import { timbrarFacturaAction } from "../actions";
import { RELACIONES_NOTA, type FacturaDetalle } from "../types";
import { ConceptosTabla } from "./ConceptosTabla";
import { TotalesDesglose } from "./TotalesDesglose";

/** Nota de crédito sin timbrar: se revisa y se timbra; para cambiarla se elimina y se vuelve a crear. */
export function NotaCreditoBorrador({ nota, puedeGestionar }: { nota: FacturaDetalle; puedeGestionar: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const timbrar = () => {
    setError(null);
    startTransition(async () => {
      const result = await timbrarFacturaAction(nota.id);
      if (result?.error) {
        setError(result.error);
        return;
      }
      notifySuccess("Nota de crédito timbrada.");
      router.refresh();
    });
  };

  return (
    <Card
      title="Nota de crédito sin timbrar"
      description={RELACIONES_NOTA.find((r) => r.clave === nota.tipoRelacion)?.nombre}
      bodyClassName="space-y-4 p-5"
    >
      <ConceptosTabla conceptos={nota.conceptos} />
      <TotalesDesglose conceptos={nota.conceptos} />
      {error && (
        <p className="flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-3.5 py-2.5 text-sm font-medium text-red-500">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </p>
      )}
      {puedeGestionar && (
        <button
          type="button"
          disabled={isPending}
          onClick={timbrar}
          className="inline-flex items-center gap-2 rounded-full bg-brand-700 px-5 py-2.5 text-sm font-semibold text-white shadow-glow transition-colors hover:bg-brand-800 disabled:opacity-70 dark:bg-brand-600 dark:text-brand-950 dark:hover:bg-brand-500"
        >
          {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
          Timbrar nota de crédito
        </button>
      )}
    </Card>
  );
}
