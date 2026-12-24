import type { ReactNode } from "react";
import { requireModulo } from "@/features/auth";
import { ROUTES } from "@/config/routes";
import { ModuleShell, type SidebarItem } from "@/features/modulos/components/ModuleShell";
import { hasPermission } from "@/features/rbac";
import { PRODUCTOS_VIEW } from "@/features/productos-facturacion";
import { ModoPruebaBanner } from "@/features/facturacion/components/ModoPruebaBanner";
import { getAmbienteTimbradoEmpresa } from "@/features/facturacion/repositories/emisor-repository";

export default async function FacturacionLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await requireModulo("facturacion");

  // Mismo criterio que `timbrar-factura.ts`: produce en 'producción' SOLO si
  // el gate de la cuenta (aprobado por Nuvio) Y el toggle de la sucursal
  // activa coinciden en 'producción'; cualquier otra combinación es sandbox.
  const ambienteEmpresa = session.empresaActiva
    ? await getAmbienteTimbradoEmpresa(session.empresaActiva.id, session.cliente.id)
    : null;
  const modoPrueba = session.cliente.ambienteTimbrado !== "produccion" || ambienteEmpresa !== "produccion";

  const items: SidebarItem[] = [
    { label: "Resumen", href: ROUTES.facturacion, icon: "home", accent: "brand", exact: true },
  ];
  if (hasPermission(session.permisos, "facturas.write")) {
    items.push({ label: "Facturación", href: ROUTES.facturar, icon: "file-pen", accent: "brand" });
  }
  items.push(
    { label: "Consultas", href: ROUTES.consultarFacturas, icon: "search", accent: "brand" },
    { label: "Notas de crédito", href: ROUTES.notasCredito, icon: "receipt", accent: "brand" },
    { label: "Complementos", href: `${ROUTES.facturacion}/pagos`, icon: "credit-card", accent: "brand" },
  );
  if (hasPermission(session.permisos, PRODUCTOS_VIEW)) {
    items.push({ label: "Productos y servicios", href: ROUTES.productosServicios, icon: "package", accent: "brand" });
  }

  return (
    <ModuleShell titulo="Facturación" icon="file-text" items={items} aviso={modoPrueba ? <ModoPruebaBanner /> : null}>
      {children}
    </ModuleShell>
  );
}
