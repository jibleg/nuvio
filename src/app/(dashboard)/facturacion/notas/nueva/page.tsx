import { notFound } from "next/navigation";
import { requirePermission } from "@/features/auth";
import { getFacturaById, getFacturasList } from "@/features/facturacion";
import { ElegirFacturaNota } from "@/features/facturacion/components/ElegirFacturaNota";
import { NotaCreditoForm } from "@/features/facturacion/components/NotaCreditoForm";
import { getNotasDeFactura, getSaldoPendienteFactura } from "@/features/facturacion/queries";
import { admiteCobro, type FacturaDetalle } from "@/features/facturacion/types";
import { listFormasPago } from "@/lib/cfdi/catalogos";

export const metadata = { title: "Nueva nota de crédito" };

/** SAT: 15 = condonación, para lo que se deja de cobrar sin devolver dinero. */
const FORMA_CONDONACION = "15";

async function Formulario({ factura, idCliente }: { factura: FacturaDetalle; idCliente: number }) {
  const [notas, saldo, formasPago] = await Promise.all([
    getNotasDeFactura(factura.folioFiscal ?? "", idCliente),
    getSaldoPendienteFactura(factura.id, idCliente),
    listFormasPago(),
  ]);
  const acreditado = notas.reduce((acc, n) => acc + n.total, 0);
  // Lo que aún se debe se condona; lo ya cobrado se devuelve como se pagó.
  const condona = saldo !== null && saldo > 0;
  const condonacion = formasPago.find((f) => f.clave === FORMA_CONDONACION)?.id ?? null;

  return (
    <NotaCreditoForm
      factura={factura}
      disponible={Math.round((Number(factura.total ?? 0) - acreditado) * 100) / 100}
      saldoPendiente={saldo}
      formasPago={formasPago}
      idFormaPagoInicial={condona ? condonacion : saldo === null ? factura.idFormaPago : null}
    />
  );
}

export default async function NuevaNotaCreditoPage({
  searchParams,
}: {
  searchParams: Promise<{ factura?: string }>;
}) {
  const session = await requirePermission("facturas.write");
  const { factura: id } = await searchParams;

  const factura = id ? await getFacturaById(Number(id), session.cliente.id) : null;
  if (id && (factura?.tipo !== "ingreso" || factura.estado !== "timbrada" || !admiteCobro(factura.estatusCancelacion))) {
    notFound();
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">Nueva nota de crédito</h1>
        <p className="mt-1 text-sm text-muted">Devuelve o descuenta parte de una factura sin cancelarla.</p>
      </div>

      {factura ? (
        <Formulario factura={factura} idCliente={session.cliente.id} />
      ) : (
        <ElegirFacturaNota
          facturas={(await getFacturasList(session.cliente.id)).filter(
            (f) => f.estado === "timbrada" && admiteCobro(f.estatusCancelacion),
          )}
        />
      )}
    </div>
  );
}
