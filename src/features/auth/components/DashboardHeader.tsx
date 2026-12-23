"use client";

import { Logo } from "@/components/ui/Logo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { ROUTES } from "@/config/routes";
import { UserMenu } from "./UserMenu";

/**
 * Barra superior del área autenticada. La navegación por módulo vive en su
 * sidebar. `enModulo`: la pinta `ModuleShell` sobre su columna de contenido,
 * y en escritorio el logo ya está en la columna de módulos.
 */
export function DashboardHeader({ enModulo = false }: { enModulo?: boolean }) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-line bg-surface/80 px-4 backdrop-blur-xl sm:px-6">
      <div className={enModulo ? "lg:invisible" : undefined}>
        <Logo href={ROUTES.dashboard} variant="icon" />
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <ThemeToggle />
        <UserMenu />
      </div>
    </header>
  );
}
