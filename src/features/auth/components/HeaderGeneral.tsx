"use client";

import { usePathname } from "next/navigation";
import { esRutaDeModulo } from "@/config/modules";
import { DashboardHeader } from "./DashboardHeader";

/**
 * Barra superior de las pantallas fuera de un módulo (portal, perfil, sin
 * permiso). Dentro de un módulo la pinta `ModuleShell` en su columna de
 * contenido, para que el sidebar ocupe todo el alto de la ventana.
 */
export function HeaderGeneral() {
  const pathname = usePathname();
  if (esRutaDeModulo(pathname)) return null;
  return <DashboardHeader />;
}
