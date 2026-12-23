import { requirePermission } from "@/features/auth";
import { hoyMexico } from "@/lib/cfdi/fecha";
import { getFacturasList } from "@/features/facturacion";
import { FacturarPanel } from "@/features/facturacion/components/FacturarPanel";
import { TimbradasRecientes } from "@/features/facturacion/components/TimbradasRecientes";

export const metadata = { title: "Facturar" };

const RECIENTES = 8;

/** `fechaTimbrado` es hora local de México: el mes en curso se toma en esa misma zona, no en la del servidor. */
function mesActualMexico(): string {
  return hoyMexico().slice(0, 7);
}

export default async function FacturarPage() {
  const session = await requirePermission("facturas.write");
  const facturas = await getFacturasList(session.cliente.id);

  const prefacturas = facturas.filter((f) => f.estado === "borrador");
  const timbradas = facturas.filter((f) => f.estado === "timbrada");
  const mes = mesActualMexico();
  const timbradasMes = timbradas.filter((f) => f.fechaTimbrado?.startsWith(mes)).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">Facturar</h1>
        <p className="mt-1 text-sm text-muted">
          Crea facturas y despacha tus prefacturas: revísalas, edítalas y tímbralas una por una o en lote.
        </p>
      </div>

      <FacturarPanel prefacturas={prefacturas} timbradasMes={timbradasMes} />
      <TimbradasRecientes facturas={timbradas.slice(0, RECIENTES)} puedeGestionar={session.permisos.includes("facturas.write")} />
    </div>
  );
}
