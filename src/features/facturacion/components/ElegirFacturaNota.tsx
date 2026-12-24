"use client";

import { useRouter } from "next/navigation";
import { FileText } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { SearchableSelect } from "@/components/ui/SearchableSelect";
import { ROUTES } from "@/config/routes";
import type { FacturaListItem } from "../types";

const formatoMoneda = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

/** Primer paso de una nota de crédito cuando no se llega desde una factura. */
export function ElegirFacturaNota({ facturas }: { facturas: FacturaListItem[] }) {
  const router = useRouter();
  return (
    <Card title="¿Qué factura vas a acreditar?" bodyClassName="p-5">
      {facturas.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No hay facturas para acreditar"
          description="Una nota de crédito se aplica a una factura timbrada y vigente."
        />
      ) : (
        <SearchableSelect
          value=""
          onChange={(id) => router.push(`${ROUTES.nuevaNotaCredito}?factura=${id}`)}
          placeholder="Selecciona la factura…"
          searchPlaceholder="Buscar por folio, cliente o folio fiscal…"
          options={facturas.map((f) => ({
            value: String(f.id),
            label: `${f.serie ?? ""}${f.folio ?? ""} · ${f.receptorNombre ?? "—"}`,
            sublabel: `${formatoMoneda.format(Number(f.total ?? 0))} · ${f.folioFiscal}`,
          }))}
        />
      )}
    </Card>
  );
}
