import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { ROUTES } from "@/config/routes";
import type { FacturaListItem } from "../types";
import { FacturaAccionesMenu } from "./FacturaAccionesMenu";

const formatoMoneda = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

/** `fechaTimbrado` llega como `YYYY-MM-DDTHH:mm:ss` en hora local del PAC: se formatea a mano, sin `Date`. */
function formatoFecha(fechaTimbrado: string): string {
  const [fecha, hora] = fechaTimbrado.split("T");
  const [anio, mes, dia] = fecha.split("-");
  return `${dia}/${mes}/${anio} ${hora?.slice(0, 5) ?? ""}`;
}

/** Últimas facturas timbradas, con su menú de acciones (correo y descargas) — el historial completo vive en "Consultas". */
export function TimbradasRecientes({
  facturas,
  puedeGestionar,
}: {
  facturas: FacturaListItem[];
  puedeGestionar: boolean;
}) {
  return (
    <Card
      title="Timbradas recientemente"
      action={
        <Link
          href={ROUTES.consultarFacturas}
          className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-800 dark:text-brand-300"
        >
          Ver todas <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      }
      bodyClassName="p-0"
    >
      {facturas.length === 0 ? (
        <p className="px-5 py-6 text-center text-sm text-muted">Aún no has timbrado facturas.</p>
      ) : (
        <ul className="divide-y divide-line">
          {facturas.map((f) => (
            <li key={f.id} className="flex items-center gap-3 px-5 py-3">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
              <Link href={`${ROUTES.facturacion}/${f.id}`} className="group min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink group-hover:text-brand-700 dark:group-hover:text-brand-300">
                  {f.receptorNombre ?? "—"}
                </p>
                <p className="text-xs text-muted">
                  {f.serie || f.folio ? `${f.serie ?? ""}${f.folio ?? ""} · ` : ""}
                  {f.fechaTimbrado ? formatoFecha(f.fechaTimbrado) : ""}
                </p>
              </Link>
              <span className="shrink-0 text-sm font-semibold tabular-nums text-ink">
                {f.total ? formatoMoneda.format(Number(f.total)) : "—"}
              </span>
              <FacturaAccionesMenu factura={f} puedeGestionar={puedeGestionar} conRecurrir={false} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
