"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Pencil, Plus, ReceiptText, Search, Wallet } from "lucide-react";
import { ROUTES } from "@/config/routes";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { Paginacion } from "@/components/ui/Paginacion";
import { StatTile } from "@/components/ui/StatTile";
import { StatusBadge, type StatusTone } from "@/components/ui/StatusBadge";
import { usePaginacion } from "@/hooks/usePaginacion";
import type { NotaCreditoListItem } from "../types";
import { FacturaAccionesMenu } from "./FacturaAccionesMenu";

const TAMANOS_PAGINA = [10, 20, 30] as const;
const formatoMoneda = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

const ESTADO: Record<NotaCreditoListItem["estado"], { tono: StatusTone; texto: string }> = {
  borrador: { tono: "neutral", texto: "Borrador" },
  timbrada: { tono: "brand", texto: "Timbrada" },
  cancelada: { tono: "danger", texto: "Cancelada" },
};

const referencia = (f: { serie: string | null; folio: number | null }) => `${f.serie ?? ""}${f.folio ?? ""}` || "Sin folio";

export function NotasCreditoListado({
  notas,
  puedeGestionar,
}: {
  notas: NotaCreditoListItem[];
  puedeGestionar: boolean;
}) {
  const [busqueda, setBusqueda] = useState("");

  const timbradas = notas.filter((n) => n.estado === "timbrada");
  const acreditado = timbradas.reduce((acc, n) => acc + Number(n.total ?? 0), 0);

  const filtradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return notas;
    return notas.filter((n) =>
      [n.receptorNombre, n.folioFiscal, referencia(n), n.facturaOriginal && referencia(n.facturaOriginal)].some((campo) =>
        campo?.toLowerCase().includes(q),
      ),
    );
  }, [notas, busqueda]);
  const paginacion = usePaginacion(filtradas, TAMANOS_PAGINA);

  const columns: DataTableColumn<NotaCreditoListItem>[] = [
    {
      key: "nota",
      header: "Nota de crédito",
      render: (n) => (
        <Link
          href={`${ROUTES.facturacion}/${n.id}`}
          className="font-semibold text-ink hover:text-brand-700 dark:hover:text-brand-300"
        >
          {n.estado === "borrador" ? `Borrador #${n.id}` : referencia(n)}
          {n.fechaTimbrado && (
            <span className="block text-xs font-normal text-muted">
              {n.fechaTimbrado.slice(0, 10).split("-").reverse().join("/")}
            </span>
          )}
        </Link>
      ),
    },
    {
      key: "factura",
      header: "Factura",
      render: (n) =>
        n.facturaOriginal ? (
          <Link
            href={`${ROUTES.facturacion}/${n.facturaOriginal.id}`}
            className="font-medium text-brand-700 hover:underline dark:text-brand-300"
          >
            {referencia(n.facturaOriginal)}
          </Link>
        ) : (
          "—"
        ),
    },
    { key: "cliente", header: "Cliente", render: (n) => <span className="text-ink-soft">{n.receptorNombre ?? "—"}</span> },
    {
      key: "total",
      header: "Total",
      align: "right",
      className: "tabular-nums font-medium text-ink",
      render: (n) => (n.total ? formatoMoneda.format(Number(n.total)) : "—"),
    },
    {
      key: "estado",
      header: "Estado",
      render: (n) => <StatusBadge tone={ESTADO[n.estado].tono}>{ESTADO[n.estado].texto}</StatusBadge>,
    },
    {
      key: "acciones",
      header: "",
      align: "right",
      render: (n) => (
        <FacturaAccionesMenu
          factura={n}
          puedeGestionar={puedeGestionar}
          conRecurrir={false}
          documento="nota de crédito"
        />
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile icon={Wallet} label="Acreditado" value={formatoMoneda.format(acreditado)} accent="from-brand-400 to-aurora-500" />
        <StatTile icon={CheckCircle2} label="Timbradas" value={timbradas.length} accent="from-emerald-400 to-brand-500" />
        <StatTile
          icon={Pencil}
          label="Borradores"
          value={notas.filter((n) => n.estado === "borrador").length}
          accent="from-sky-soft to-brand-400"
        />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative sm:max-w-xs sm:flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por cliente, folio o factura"
            className="w-full rounded-full border border-line bg-surface py-2.5 pl-10 pr-4 text-sm text-ink outline-none transition-colors placeholder:text-muted focus:border-brand-400"
          />
        </div>
        {puedeGestionar && (
          <Link
            href={ROUTES.nuevaNotaCredito}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white shadow-glow transition-colors hover:bg-brand-800 dark:bg-brand-600 dark:text-brand-950 dark:hover:bg-brand-500"
          >
            <Plus className="h-4 w-4" />
            Nueva nota de crédito
          </Link>
        )}
      </div>

      <DataTable
        columns={columns}
        data={paginacion.visibles}
        getRowKey={(n) => n.id}
        emptyState={
          <EmptyState
            icon={ReceiptText}
            title={notas.length === 0 ? "Aún no hay notas de crédito" : "Sin resultados"}
            description={
              notas.length === 0
                ? "Úsalas para devolver o descontar parte de una factura sin cancelarla."
                : "Ajusta la búsqueda para ver más resultados."
            }
          />
        }
      />
      <Paginacion paginacion={paginacion} unidad="notas de crédito" />
    </div>
  );
}
