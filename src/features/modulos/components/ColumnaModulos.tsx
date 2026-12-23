"use client";

import type { FocusEvent } from "react";
import Link from "next/link";
import { LogoMark } from "@/components/ui/Logo";
import { ROUTES } from "@/config/routes";
import { SelectorModulos } from "./SelectorModulos";

/** Ancho de la columna (`w-16`); `ModuleShell` corre el sidebar y el contenido a partir de aquí. */
export const COLUMNA_MODULOS_CLASS = "w-16";

/** Tinta oscura con un velo del color de marca hacia abajo. */
const FONDO =
  "linear-gradient(180deg, #071a1d 0%, #071a1d 45%, color-mix(in srgb, var(--color-brand-700) 45%, #071a1d) 100%)";

/**
 * Columna fija de escritorio a la izquierda del sidebar, de alto completo: el
 * logo (vuelve al portal de módulos) y una ficha por módulo para cambiar de
 * módulo sin pasar por el portal. Va por encima del sidebar (z) para que el
 * tooltip de cada ficha no quede tapado.
 *
 * Cuando `visible` es falso se desliza fuera de pantalla; queda una franja en
 * el borde izquierdo que la vuelve a mostrar al pasar el puntero. Sigue siendo
 * alcanzable con Tab: al recibir foco reaparece.
 */
export function ColumnaModulos({
  actual,
  visible,
  onRetener,
  onSoltar,
}: {
  actual: string | undefined;
  visible: boolean;
  onRetener: () => void;
  onSoltar: () => void;
}) {
  const alPerderFoco = (e: FocusEvent<HTMLElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget)) onSoltar();
  };

  return (
    <>
      {!visible && (
        <div
          aria-hidden
          onMouseEnter={onRetener}
          className="group fixed inset-y-0 left-0 z-50 hidden w-3 items-center lg:flex"
        >
          <span className="ml-1 h-16 w-1 rounded-full bg-white/40 transition-all group-hover:h-24 group-hover:bg-white/70" />
        </div>
      )}
      <aside
        aria-label="Módulos"
        onMouseEnter={onRetener}
        onMouseLeave={onSoltar}
        onFocus={onRetener}
        onBlur={alPerderFoco}
        className={`fixed inset-y-0 left-0 z-50 hidden flex-col items-center border-r border-white/5 py-4 transition-transform duration-300 ease-out motion-reduce:transition-none lg:flex ${COLUMNA_MODULOS_CLASS} ${
          visible ? "translate-x-0" : "-translate-x-full"
        }`}
        style={{ background: FONDO }}
      >
        <Link
          href={ROUTES.dashboard}
          title="Todos los módulos"
          aria-label="Todos los módulos"
          className="grid h-10 w-10 place-items-center rounded-xl bg-white p-1.5 ring-1 ring-white/15 transition hover:scale-105 dark:bg-brand-950"
        >
          <LogoMark className="h-full w-full" />
        </Link>
        <div className="mt-4 h-px w-8 bg-white/10" aria-hidden />
        <div className="flex flex-1 items-center">
          <SelectorModulos actual={actual} vertical />
        </div>
      </aside>
    </>
  );
}
