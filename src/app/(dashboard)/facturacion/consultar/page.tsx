import { requirePermission } from "@/features/auth";
import { FacturasListado, getFacturasConsulta } from "@/features/facturacion";
import { hoyMexico } from "@/lib/cfdi/fecha";

export const metadata = { title: "Consultar facturas" };

export default async function ConsultarFacturasPage() {
  const session = await requirePermission("facturas.consulta");
  const puedeGestionar = session.permisos.includes("facturas.write");
  const facturas = await getFacturasConsulta(session.cliente.id);
  // El periodo por defecto es el mes en curso; se calcula aquí (hora de México)
  // y no en el navegador, para que servidor y cliente pinten lo mismo.
  const hoy = hoyMexico();
  const rangoInicial = { desde: `${hoy.slice(0, 7)}-01`, hasta: hoy };

  return (
    <div>
      <div className="mb-6">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">Consultar facturas</h1>
        <p className="mt-1 text-sm text-muted">Busca y consulta todas tus facturas CFDI 4.0.</p>
      </div>

      <FacturasListado facturas={facturas} puedeGestionar={puedeGestionar} rangoInicial={rangoInicial} />
    </div>
  );
}
