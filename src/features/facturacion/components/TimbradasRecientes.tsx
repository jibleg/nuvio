import Link from "next/link";
import { ArrowRight, CheckCircle2, FileCode2, FileDown } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { ROUTES } from "@/config/routes";
import type { FacturaListItem } from "../types";

const formatoMoneda = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

/** `fechaTimbrado` llega como `YYYY-MM-DDTHH:mm:ss` en hora local del PAC: se formatea a mano, sin `Date`. */
function formatoFecha(fechaTimbrado: string): string {
  const [fecha, hora] = fechaTimbrado.split("T");
  const [anio, mes, dia] = fecha.split("-");
  return `${dia}/${mes}/${anio} ${hora?.slice(0, 5) ?? ""}`;
}

const enlaceClass =
  "grid h-7 w-7 place-items-center rounded-full text-muted transition-colors hover:bg-cloud hover:text-brand-700 dark:hover:text-brand-300";

/** Últimas facturas timbradas, con descarga directa — el historial completo vive en "Consultar facturas". */
export function TimbradasRecientes({ facturas }: { facturas: FacturaListItem[] }) {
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
              <a href={`${ROUTES.facturacion}/${f.id}/pdf`} download className={enlaceClass} title="Descargar PDF" aria-label="Descargar PDF">
                <FileDown className="h-3.5 w-3.5" />
              </a>
              <a href={`${ROUTES.facturacion}/${f.id}/xml`} download className={enlaceClass} title="Descargar XML" aria-label="Descargar XML">
                <FileCode2 className="h-3.5 w-3.5" />
              </a>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
