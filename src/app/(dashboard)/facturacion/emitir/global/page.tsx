import { requirePermission } from "@/features/auth";
import { FacturaGlobalForm } from "@/features/facturacion/components/FacturaGlobalForm";

export const metadata = { title: "Factura global" };

export default async function FacturaGlobalPage() {
  await requirePermission("facturas.write");

  return (
    <div>
      <div className="mb-6">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">Factura global</h1>
        <p className="mt-1 text-sm text-muted">
          Reúne en un solo CFDI las ventas al público en general por las que nadie pidió factura.
        </p>
      </div>

      <FacturaGlobalForm />
    </div>
  );
}
