"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Paginacion as PaginacionEstado } from "@/hooks/usePaginacion";

type Hueco = "…";

/** Primera, última, la actual y sus vecinas; el resto se resume con "…". */
function paginasVisibles(actual: number, total: number): (number | Hueco)[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const set = new Set([1, total, actual - 1, actual, actual + 1].filter((p) => p >= 1 && p <= total));
  const orden = [...set].sort((a, b) => a - b);
  const salida: (number | Hueco)[] = [];
  orden.forEach((p, i) => {
    if (i > 0 && p - orden[i - 1] > 1) salida.push("…");
    salida.push(p);
  });
  return salida;
}

const BOTON =
  "grid h-8 min-w-8 place-items-center rounded-lg px-2 text-xs font-semibold transition-colors disabled:pointer-events-none disabled:opacity-40";

/**
 * Pie de tabla con resumen ("1–10 de 23"), tamaño de página y navegación.
 * No pinta nada si la lista cabe en el tamaño de página más chico.
 */
export function Paginacion<T>({ paginacion, unidad = "registros" }: { paginacion: PaginacionEstado<T>; unidad?: string }) {
  const { aplica, pagina, totalPaginas, tamano, tamanos, desde, hasta, total, irA, setTamano } = paginacion;
  if (!aplica) return null;

  return (
    <nav
      aria-label="Paginación"
      className="flex flex-col gap-3 text-sm text-muted sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-center gap-3">
        <p className="tabular-nums">
          <span className="font-semibold text-ink">
            {desde}–{hasta}
          </span>{" "}
          de {total} {unidad}
        </p>
        {tamanos.length > 1 && (
          <>
            <div role="group" aria-label="Por página" className="inline-flex rounded-xl border border-line bg-surface p-0.5">
              {tamanos.map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={t === tamano}
                  onClick={() => setTamano(t)}
                  className={`${BOTON} h-7 ${
                    t === tamano
                      ? "bg-gradient-to-br from-brand-400 to-aurora-500 text-white shadow-sm"
                      : "text-ink-soft hover:bg-cloud"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <span className="hidden text-xs sm:inline">por página</span>
          </>
        )}
      </div>

      {totalPaginas > 1 && (
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => irA(pagina - 1)}
            disabled={pagina === 1}
            aria-label="Página anterior"
            className={`${BOTON} text-ink-soft hover:bg-cloud`}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          {paginasVisibles(pagina, totalPaginas).map((p, i) =>
            p === "…" ? (
              <span key={`hueco-${i}`} className="px-1 text-xs" aria-hidden>
                …
              </span>
            ) : (
              <button
                key={p}
                type="button"
                onClick={() => irA(p)}
                aria-current={p === pagina ? "page" : undefined}
                className={`${BOTON} ${
                  p === pagina
                    ? "bg-brand-700 text-white dark:bg-brand-600 dark:text-brand-950"
                    : "text-ink-soft hover:bg-cloud"
                }`}
              >
                {p}
              </button>
            ),
          )}
          <button
            type="button"
            onClick={() => irA(pagina + 1)}
            disabled={pagina === totalPaginas}
            aria-label="Página siguiente"
            className={`${BOTON} text-ink-soft hover:bg-cloud`}
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </nav>
  );
}
