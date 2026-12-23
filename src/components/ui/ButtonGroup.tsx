"use client";

import type { ComponentType } from "react";

export type ButtonGroupOption<T extends string> = {
  value: T;
  label: string;
  icon?: ComponentType<{ className?: string }>;
  /** Degradado Tailwind del segmento activo (p. ej. "from-emerald-400 to-brand-500"). Clases literales. */
  accent: string;
  /** Color del icono cuando el segmento está inactivo (p. ej. "text-emerald-500"). */
  tint: string;
  /** Contador opcional junto a la etiqueta. */
  count?: number;
};

/**
 * Grupo de botones segmentado de selección única: una barra con un segmento
 * por opción, cada uno con su propio color. El activo se rellena con su
 * degradado; los demás muestran el color solo en el icono. Alto fijo `h-10`
 * para alinear con otros controles de la misma fila (p. ej. `DateField` con
 * `className="h-10"`).
 */
export function ButtonGroup<T extends string>({
  options,
  value,
  onChange,
  "aria-label": ariaLabel,
}: {
  options: ButtonGroupOption<T>[];
  value: T;
  onChange: (value: T) => void;
  "aria-label": string;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="inline-flex h-10 max-w-full overflow-x-auto rounded-2xl border border-line bg-surface p-1 shadow-soft"
    >
      {options.map((option) => {
        const activo = option.value === value;
        const Icon = option.icon;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={activo}
            onClick={() => onChange(option.value)}
            className={`inline-flex h-full shrink-0 items-center gap-2 rounded-xl px-3.5 text-xs font-semibold transition-all duration-200 ${
              activo
                ? `bg-gradient-to-br ${option.accent} text-white shadow-sm`
                : "text-ink-soft hover:bg-cloud hover:text-ink"
            }`}
          >
            {Icon && <Icon className={`h-4 w-4 ${activo ? "text-white" : option.tint}`} />}
            {option.label}
            {option.count !== undefined && (
              <span
                className={`min-w-5 rounded-full px-1.5 py-0.5 text-center text-[10px] font-bold tabular-nums ${
                  activo ? "bg-white/25 text-white" : "bg-cloud text-muted"
                }`}
              >
                {option.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
