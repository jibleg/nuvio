import { requirePermission } from "@/features/auth";
import { NotasCreditoListado } from "@/features/facturacion/components/NotasCreditoListado";
import { getNotasCreditoList } from "@/features/facturacion/queries";

export const metadata = { title: "Notas de crédito" };

export default async function NotasCreditoPage() {
  const session = await requirePermission("facturas.consulta");
  const notas = await getNotasCreditoList(session.cliente.id);

  return (
    <div>
      <div className="mb-6">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">Notas de crédito</h1>
        <p className="mt-1 text-sm text-muted">Devoluciones, descuentos y bonificaciones sobre facturas ya timbradas.</p>
      </div>

      <NotasCreditoListado notas={notas} puedeGestionar={session.permisos.includes("facturas.write")} />
    </div>
  );
}
