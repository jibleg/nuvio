import { requirePermission } from "@/features/auth";
import {
  getProductosList,
  ProductosAdmin,
  PRODUCTOS_MANAGE,
  PRODUCTOS_VIEW,
} from "@/features/productos-facturacion";

export const metadata = {
  title: "Productos y servicios",
};

export default async function ProductosServiciosPage() {
  const session = await requirePermission(PRODUCTOS_VIEW);
  const puedeGestionar = session.permisos.includes(PRODUCTOS_MANAGE);
  const productos = await getProductosList(session.cliente.id);

  return (
    <div>
      <div className="mb-6">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">
          Productos y servicios
        </h1>
        <p className="mt-1 text-sm text-muted">
          Tu catálogo para facturar más rápido: elige un producto al agregar un concepto y se
          llenan solas sus claves SAT, descripción y precio.
        </p>
      </div>

      <ProductosAdmin productos={productos} puedeGestionar={puedeGestionar} />
    </div>
  );
}
