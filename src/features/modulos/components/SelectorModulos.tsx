"use client";

import Link from "next/link";
import type { KeyboardEvent } from "react";
import { resolveModulos } from "@/config/modules";
import { useSession } from "@/features/auth/components/SessionProvider";
import { ModuleIcon } from "./module-icons";

/**
 * Accesos a los módulos del operador: una ficha con el color de cada uno; la
 * del módulo actual va resaltada. `vertical` es la columna a la izquierda del
 * sidebar (nombre y descripción en un tooltip al lado); sin él, fila para el
 * cajón móvil. Flechas, Inicio y Fin mueven el foco entre fichas.
 */
export function SelectorModulos({ actual, vertical = false }: { actual: string | undefined; vertical?: boolean }) {
  const { modulos: claves } = useSession();
  const modulos = resolveModulos(claves);

  const alTeclear = (evento: KeyboardEvent<HTMLElement>) => {
    const atras = vertical ? "ArrowUp" : "ArrowLeft";
    const adelante = vertical ? "ArrowDown" : "ArrowRight";
    if (![atras, adelante, "Home", "End"].includes(evento.key)) return;
    const enlaces = [...evento.currentTarget.querySelectorAll<HTMLAnchorElement>("a")];
    const indice = enlaces.indexOf(document.activeElement as HTMLAnchorElement);
    const siguiente =
      evento.key === "Home"
        ? 0
        : evento.key === "End"
          ? enlaces.length - 1
          : (indice + (evento.key === adelante ? 1 : -1) + enlaces.length) % enlaces.length;
    evento.preventDefault();
    enlaces[siguiente]?.focus();
  };

  return (
    <nav aria-label="Cambiar de módulo" onKeyDown={alTeclear}>
      <ul className={`flex items-center ${vertical ? "flex-col gap-3" : "flex-wrap gap-2"}`}>
        {modulos.map((modulo) => {
          const isActual = modulo.key === actual;
          const etiqueta = modulo.disponible ? modulo.nombre : `${modulo.nombre} · Próximamente`;
          return (
            <li key={modulo.key}>
              <Link
                href={modulo.homeHref}
                aria-label={isActual ? `${modulo.nombre}, módulo actual` : `Ir a ${modulo.nombre}`}
                aria-current={isActual ? "page" : undefined}
                title={vertical ? undefined : etiqueta}
                className={`group relative grid place-items-center rounded-xl bg-gradient-to-br ${modulo.acento} text-white outline-none transition duration-200 focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 motion-reduce:transition-none ${
                  vertical ? "h-10 w-10 focus-visible:ring-offset-slate-950" : "h-10 w-10 focus-visible:ring-offset-surface"
                } ${
                  isActual
                    ? "scale-110 shadow-glow ring-2 ring-white"
                    : `${modulo.disponible ? "opacity-75" : "opacity-40 grayscale"} hover:scale-110 hover:opacity-100 hover:grayscale-0 focus-visible:opacity-100`
                }`}
              >
                <ModuleIcon name={modulo.icon} className="h-[18px] w-[18px]" />
                {vertical && (
                  <span
                    role="tooltip"
                    className="pointer-events-none invisible absolute left-full top-1/2 z-50 ml-4 w-max max-w-[260px] -translate-x-1 -translate-y-1/2 rounded-lg bg-slate-900 px-2.5 py-1.5 text-left text-xs font-medium text-white opacity-0 shadow-lg ring-1 ring-white/10 transition duration-150 group-hover:visible group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:visible group-focus-visible:translate-x-0 group-focus-visible:opacity-100 motion-reduce:transition-none"
                  >
                    <span className="absolute -left-1 top-1/2 h-2 w-2 -translate-y-1/2 rotate-45 bg-slate-900" aria-hidden />
                    <span className="block font-semibold">
                      {modulo.nombre}
                      {isActual && " (actual)"}
                      {!modulo.disponible && " · Próximamente"}
                    </span>
                    <span className="block text-[11px] font-normal text-slate-300">
                      {modulo.descripcion}
                    </span>
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
