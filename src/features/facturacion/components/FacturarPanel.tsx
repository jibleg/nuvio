"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, FilePen, Plus, Search, Stamp, Store, Wallet, X } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatTile } from "@/components/ui/StatTile";
import { ROUTES } from "@/config/routes";
import type { FacturaListItem } from "../types";
import { EliminarBorradorModal } from "./EliminarBorradorModal";
import { PrefacturasTabla } from "./PrefacturasTabla";
import { TimbrarLoteModal } from "./TimbrarLoteModal";

const formatoMoneda = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

function sumaTotales(facturas: FacturaListItem[]): number {
  return facturas.reduce((acc, f) => acc + (f.total ? Number(f.total) : 0), 0);
}

function coincide(f: FacturaListItem, texto: string): boolean {
  const q = texto.trim().toLowerCase();
  if (!q) return true;
  return [String(f.id), f.receptorNombre, f.receptorRfc, f.emisorNombre].some((campo) =>
    campo?.toLowerCase().includes(q),
  );
}

/**
 * Bandeja de trabajo de "Facturar": crear facturas y despachar prefacturas
 * (editar, timbrar una o varias, eliminar). La consulta del historial vive
 * aparte, en "Consultar facturas".
 */
export function FacturarPanel({
  prefacturas,
  timbradasMes,
}: {
  prefacturas: FacturaListItem[];
  timbradasMes: number;
}) {
  const router = useRouter();
  const [busqueda, setBusqueda] = useState("");
  const [seleccion, setSeleccion] = useState<Set<number>>(new Set());
  const [aTimbrar, setATimbrar] = useState<FacturaListItem[] | null>(null);
  const [aEliminar, setAEliminar] = useState<FacturaListItem | null>(null);

  const visibles = useMemo(() => prefacturas.filter((f) => coincide(f, busqueda)), [prefacturas, busqueda]);
  // Solo cuenta lo seleccionado que sigue existiendo (tras timbrar/eliminar, el listado cambia).
  const seleccionadas = useMemo(() => prefacturas.filter((f) => seleccion.has(f.id)), [prefacturas, seleccion]);

  const alCerrarTimbrado = (huboCambios: boolean) => {
    setATimbrar(null);
    if (!huboCambios) return;
    setSeleccion(new Set());
    router.refresh();
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile icon={FilePen} label="Prefacturas por timbrar" value={prefacturas.length} accent="from-sky-soft to-brand-400" />
        <StatTile
          icon={Wallet}
          label="Monto por timbrar"
          value={formatoMoneda.format(sumaTotales(prefacturas))}
          accent="from-brand-400 to-aurora-500"
        />
        <StatTile icon={CheckCircle2} label="Timbradas este mes" value={timbradasMes} accent="from-emerald-400 to-brand-500" />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative sm:max-w-sm sm:flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar prefactura por #, cliente, RFC o emisor"
            className="w-full rounded-full border border-line bg-surface py-2.5 pl-10 pr-4 text-sm text-ink outline-none transition-colors placeholder:text-muted focus:border-brand-400"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={ROUTES.facturaGlobal}
            className="inline-flex items-center justify-center gap-2 rounded-full border border-line px-4 py-2.5 text-sm font-semibold text-ink-soft transition-colors hover:border-brand-300 hover:text-brand-700 dark:hover:text-brand-300"
          >
            <Store className="h-4 w-4" />
            Factura global
          </Link>
          <Link
            href={ROUTES.nuevaFactura}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white shadow-glow transition-colors hover:bg-brand-800 dark:bg-brand-600 dark:text-brand-950 dark:hover:bg-brand-500"
          >
            <Plus className="h-4 w-4" />
            Nueva factura
          </Link>
        </div>
      </div>

      {seleccionadas.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-brand-300/60 bg-brand-500/5 px-4 py-3">
          <p className="text-sm text-ink">
            <strong>{seleccionadas.length}</strong> seleccionada{seleccionadas.length === 1 ? "" : "s"} ·{" "}
            {formatoMoneda.format(sumaTotales(seleccionadas))}
          </p>
          <button
            type="button"
            onClick={() => setATimbrar(seleccionadas)}
            className="inline-flex items-center gap-2 rounded-full bg-brand-700 px-4 py-2 text-sm font-semibold text-white shadow-glow transition-colors hover:bg-brand-800 dark:bg-brand-600 dark:text-brand-950 dark:hover:bg-brand-500"
          >
            <Stamp className="h-4 w-4" />
            Timbrar seleccionadas
          </button>
          <button
            type="button"
            onClick={() => setSeleccion(new Set())}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium text-ink-soft transition-colors hover:text-brand-600"
          >
            <X className="h-4 w-4" />
            Quitar selección
          </button>
        </div>
      )}

      {visibles.length > 0 ? (
        <PrefacturasTabla
          prefacturas={visibles}
          seleccion={seleccion}
          onSeleccion={setSeleccion}
          onTimbrar={(f) => setATimbrar([f])}
          onEliminar={setAEliminar}
        />
      ) : (
        <div className="rounded-2xl border border-line bg-surface shadow-soft">
          <EmptyState
            icon={FilePen}
            title={prefacturas.length === 0 ? "No tienes prefacturas pendientes" : "Sin resultados"}
            description={
              prefacturas.length === 0
                ? "Crea una factura y guárdala como borrador para timbrarla después, o timbra directo."
                : "Ajusta la búsqueda para ver más prefacturas."
            }
          />
        </div>
      )}

      <TimbrarLoteModal open={aTimbrar !== null} prefacturas={aTimbrar ?? []} onClose={alCerrarTimbrado} />
      <EliminarBorradorModal
        open={aEliminar !== null}
        idFactura={aEliminar?.id ?? 0}
        onClose={() => setAEliminar(null)}
      />
    </div>
  );
}
