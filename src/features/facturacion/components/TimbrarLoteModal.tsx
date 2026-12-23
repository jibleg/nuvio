"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, Stamp, XCircle } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { timbrarFacturaAction } from "../actions";
import type { FacturaListItem } from "../types";

const formatoMoneda = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

type Fase = "confirmar" | "procesando" | "terminado";
type Resultado = { estado: "pendiente" | "timbrando" | "ok" } | { estado: "error"; mensaje: string };

/**
 * Timbra una o varias prefacturas, de una en una (cada timbrado es una
 * llamada al PAC con su propio resultado): si una falla, las demás siguen.
 * No se puede cerrar a medio proceso para no perder de vista qué quedó
 * timbrado y qué no.
 */
export function TimbrarLoteModal({
  open,
  prefacturas,
  onClose,
}: {
  open: boolean;
  prefacturas: FacturaListItem[];
  /** `huboCambios` = al menos una se timbró: el listado debe refrescarse. */
  onClose: (huboCambios: boolean) => void;
}) {
  const [fase, setFase] = useState<Fase>("confirmar");
  const [resultados, setResultados] = useState<Record<number, Resultado>>({});

  useEffect(() => {
    if (open) {
      setFase("confirmar");
      setResultados({});
    }
  }, [open]);

  const total = prefacturas.reduce((acc, f) => acc + (f.total ? Number(f.total) : 0), 0);
  const exitosas = Object.values(resultados).filter((r) => r.estado === "ok").length;
  const fallidas = Object.values(resultados).filter((r) => r.estado === "error").length;

  async function timbrar() {
    setFase("procesando");
    for (const prefactura of prefacturas) {
      setResultados((prev) => ({ ...prev, [prefactura.id]: { estado: "timbrando" } }));
      const result = await timbrarFacturaAction(prefactura.id).catch(() => ({
        error: "No se pudo contactar al servidor.",
      }));
      setResultados((prev) => ({
        ...prev,
        [prefactura.id]: result?.error ? { estado: "error", mensaje: result.error } : { estado: "ok" },
      }));
    }
    setFase("terminado");
  }

  const cerrar = () => {
    if (fase === "procesando") return;
    onClose(exitosas > 0);
  };

  const titulo = prefacturas.length === 1 ? "Timbrar prefactura" : `Timbrar ${prefacturas.length} prefacturas`;

  return (
    <Modal open={open} onClose={cerrar} title={titulo} size="md" closeOnOverlayClick={false}>
      <div className="space-y-4">
        {fase === "confirmar" && (
          <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
            <p className="text-sm text-ink">
              Se enviarán al SAT por un total de <strong>{formatoMoneda.format(total)}</strong>. Un CFDI timbrado ya
              no se puede editar ni borrar, solo cancelar.
            </p>
          </div>
        )}

        <ul className="max-h-72 divide-y divide-line overflow-auto rounded-xl border border-line">
          {prefacturas.map((f) => (
            <li key={f.id} className="flex items-center gap-3 px-3.5 py-2.5 text-sm">
              <IconoResultado resultado={resultados[f.id]} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-ink">
                  #{f.id} · {f.receptorNombre ?? "Sin cliente"}
                </p>
                {resultados[f.id]?.estado === "error" && (
                  <p className="text-xs text-red-500">
                    {(resultados[f.id] as { mensaje: string }).mensaje}
                  </p>
                )}
              </div>
              <span className="shrink-0 tabular-nums text-ink-soft">
                {f.total ? formatoMoneda.format(Number(f.total)) : "—"}
              </span>
            </li>
          ))}
        </ul>

        {fase === "terminado" && (
          <p className="text-sm font-medium text-ink">
            {exitosas} timbrada{exitosas === 1 ? "" : "s"}
            {fallidas > 0 && <span className="text-red-500"> · {fallidas} con error (siguen como prefactura)</span>}
          </p>
        )}

        <div className="flex items-center gap-3 border-t border-line pt-4">
          {fase === "terminado" ? (
            <button
              type="button"
              onClick={cerrar}
              className="inline-flex items-center gap-2 rounded-full bg-brand-700 px-5 py-2.5 text-sm font-semibold text-white shadow-glow transition-colors hover:bg-brand-800 dark:bg-brand-600 dark:text-brand-950 dark:hover:bg-brand-500"
            >
              Listo
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={timbrar}
                disabled={fase === "procesando"}
                className="inline-flex items-center gap-2 rounded-full bg-brand-700 px-5 py-2.5 text-sm font-semibold text-white shadow-glow transition-colors hover:bg-brand-800 disabled:opacity-70 dark:bg-brand-600 dark:text-brand-950 dark:hover:bg-brand-500"
              >
                {fase === "procesando" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Stamp className="h-4 w-4" />}
                {fase === "procesando" ? "Timbrando…" : "Sí, timbrar"}
              </button>
              <button
                type="button"
                onClick={cerrar}
                disabled={fase === "procesando"}
                className="rounded-full px-4 py-2.5 text-sm font-medium text-ink-soft transition-colors hover:text-brand-600 disabled:opacity-50"
              >
                Cancelar
              </button>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}

function IconoResultado({ resultado }: { resultado: Resultado | undefined }) {
  if (!resultado || resultado.estado === "pendiente") {
    return <span className="h-4 w-4 shrink-0 rounded-full border-2 border-line" />;
  }
  if (resultado.estado === "timbrando") return <Loader2 className="h-4 w-4 shrink-0 animate-spin text-brand-600" />;
  if (resultado.estado === "ok") return <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />;
  return <XCircle className="h-4 w-4 shrink-0 text-red-500" />;
}
