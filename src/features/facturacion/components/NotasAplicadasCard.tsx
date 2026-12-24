import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ROUTES } from "@/config/routes";
import type { NotaAplicada } from "../types";

const formatoMoneda = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

/** Notas de crédito vivas de una factura, con lo que suman. */
export function NotasAplicadasCard({ notas }: { notas: NotaAplicada[] }) {
  const total = notas.reduce((acc, n) => acc + n.total, 0);
  return (
    <Card title="Notas de crédito" description={`Acreditado: ${formatoMoneda.format(total)}`} bodyClassName="px-5 py-2">
      <div className="divide-y divide-line">
        {notas.map((n) => (
          <Link
            key={n.id}
            href={`${ROUTES.facturacion}/${n.id}`}
            className="flex items-center justify-between gap-3 py-2.5 text-sm hover:text-brand-700 dark:hover:text-brand-300"
          >
            <span className="font-medium text-ink">
              {n.estado === "borrador" ? `Borrador #${n.id}` : `${n.serie ?? ""}${n.folio ?? ""}`}
            </span>
            <span className="flex-1 text-muted">{n.fechaTimbrado?.slice(0, 10).split("-").reverse().join("/")}</span>
            {n.estado === "borrador" && <StatusBadge tone="neutral">Sin timbrar</StatusBadge>}
            <span className="font-medium tabular-nums text-ink">{formatoMoneda.format(n.total)}</span>
          </Link>
        ))}
      </div>
    </Card>
  );
}
