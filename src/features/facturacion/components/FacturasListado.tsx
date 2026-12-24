"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Ban,
  CheckCircle2,
  FileText,
  HandCoins,
  Layers,
  Pencil,
  Search,
  Wallet,
} from "lucide-react";
import { ROUTES } from "@/config/routes";
import { ButtonGroup, type ButtonGroupOption } from "@/components/ui/ButtonGroup";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { DateField, FECHA_MINIMA_OPERACION, todayISO } from "@/components/ui/DateField";
import { EmptyState } from "@/components/ui/EmptyState";
import { Paginacion } from "@/components/ui/Paginacion";
import { StatTile } from "@/components/ui/StatTile";
import { StatusBadge, type StatusTone } from "@/components/ui/StatusBadge";
import { usePaginacion } from "@/hooks/usePaginacion";
import type { FacturaConsultaItem } from "../types";
import { FacturaAccionesMenu } from "./FacturaAccionesMenu";

const formatoMoneda = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

/**
 * `fechaTimbrado` llega como `YYYY-MM-DDTHH:mm:ss` (hora local ya sellada
 * por el PAC, sin offset) — se formatea a mano en vez de `new Date(...)`
 * para no depender de cómo el navegador interprete un datetime sin
 * timezone.
 */
function formatoFechaTimbrado(fechaTimbrado: string): string {
  const [fecha, hora] = fechaTimbrado.split("T");
  const [anio, mes, dia] = fecha.split("-");
  return `${dia}/${mes}/${anio}, ${hora?.slice(0, 5) ?? ""}`;
}

const TONE_POR_ESTADO: Record<FacturaConsultaItem["estado"], StatusTone> = {
  borrador: "neutral",
  timbrada: "brand",
  cancelada: "danger",
};

const ETIQUETA_POR_ESTADO: Record<FacturaConsultaItem["estado"], string> = {
  borrador: "Borrador",
  timbrada: "Timbrada",
  cancelada: "Cancelada",
};

const ICONO_POR_ESTADO: Record<FacturaConsultaItem["estado"], typeof FileText> = {
  borrador: Pencil,
  timbrada: CheckCircle2,
  cancelada: Ban,
};

type Filtro = "todas" | "por-cobrar" | FacturaConsultaItem["estado"];

function tieneSaldo(f: FacturaConsultaItem): boolean {
  return f.cobranza !== null && f.cobranza.saldo > 0;
}

/** Mismos colores que las tarjetas de resumen, para que filtro y tarjeta se lean juntos. */
const TAMANOS_PAGINA = [10, 20, 30] as const;

const FILTROS: Omit<ButtonGroupOption<Filtro>, "count">[] = [
  { value: "todas", label: "Todas", icon: Layers, accent: "from-brand-400 to-aurora-500", tint: "text-brand-500" },
  { value: "borrador", label: "Borradores", icon: Pencil, accent: "from-sky-soft to-brand-400", tint: "text-sky-500" },
  { value: "timbrada", label: "Timbradas", icon: CheckCircle2, accent: "from-emerald-400 to-brand-500", tint: "text-emerald-500" },
  { value: "por-cobrar", label: "Por cobrar", icon: HandCoins, accent: "from-sunrise-300 to-sunrise-500", tint: "text-sunrise-500" },
  { value: "cancelada", label: "Canceladas", icon: Ban, accent: "from-slate-400 to-slate-500", tint: "text-slate-400" },
];

export function FacturasListado({
  facturas,
  puedeGestionar,
  rangoInicial,
}: {
  facturas: FacturaConsultaItem[];
  puedeGestionar: boolean;
  /** Periodo con el que abre la consulta (`AAAA-MM-DD`); "Limpiar" en cada fecha lo quita. */
  rangoInicial: { desde: string; hasta: string };
}) {
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [desde, setDesde] = useState(rangoInicial.desde);
  const [hasta, setHasta] = useState(rangoInicial.hasta);

  // Los borradores no tienen fecha de timbrado: siguen a la vista sea cual sea el
  // periodo, porque son trabajo pendiente. Tarjetas y contadores siguen al periodo.
  const enPeriodo = useMemo(
    () =>
      facturas.filter((f) => {
        if (!f.fechaTimbrado) return f.estado === "borrador" || (!desde && !hasta);
        if (desde && f.fechaTimbrado < desde) return false;
        if (hasta && f.fechaTimbrado > `${hasta}T23:59:59`) return false;
        return true;
      }),
    [facturas, desde, hasta],
  );

  // Lo que se debe no caduca con el periodo: una factura de hace tres meses sin
  // pagar es justo la que hay que cobrar, y el mes en curso la escondería.
  const porCobrar = useMemo(() => facturas.filter(tieneSaldo), [facturas]);
  const totalPorCobrar = porCobrar.reduce((acc, f) => acc + (f.cobranza?.saldo ?? 0), 0);

  const resumen = useMemo(() => {
    const timbradas = enPeriodo.filter((f) => f.estado === "timbrada");
    const facturado = timbradas.reduce((acc, f) => acc + (f.total ? Number(f.total) : 0), 0);
    return {
      timbradas: timbradas.length,
      borradores: enPeriodo.filter((f) => f.estado === "borrador").length,
      canceladas: enPeriodo.filter((f) => f.estado === "cancelada").length,
      facturado,
    };
  }, [enPeriodo]);

  const conteoPorFiltro: Record<Filtro, number> = {
    todas: enPeriodo.length,
    borrador: resumen.borradores,
    timbrada: resumen.timbradas,
    "por-cobrar": porCobrar.length,
    cancelada: resumen.canceladas,
  };

  const filtradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return (filtro === "por-cobrar" ? porCobrar : enPeriodo).filter((f) => {
      if (filtro !== "todas" && filtro !== "por-cobrar" && f.estado !== filtro) return false;
      if (!q) return true;
      return (
        f.receptorNombre?.toLowerCase().includes(q) ||
        f.emisorNombre?.toLowerCase().includes(q) ||
        f.folioFiscal?.toLowerCase().includes(q)
      );
    });
  }, [enPeriodo, porCobrar, busqueda, filtro]);
  const paginacion = usePaginacion(filtradas, TAMANOS_PAGINA);

  const columns: DataTableColumn<FacturaConsultaItem>[] = [
    {
      key: "factura",
      header: "Factura",
      render: (f) => (
        <Link href={`${ROUTES.facturacion}/${f.id}`} className="group flex items-center gap-3">
          <span
            aria-hidden
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-400 to-aurora-500 text-white"
          >
            <FileText className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            {f.folioFiscal ? (
              <p className="truncate font-mono text-xs font-medium text-ink group-hover:text-brand-700 dark:group-hover:text-brand-300">
                {f.folioFiscal}
              </p>
            ) : (
              <p className="font-semibold text-ink group-hover:text-brand-700 dark:group-hover:text-brand-300">
                Borrador #{f.id}
              </p>
            )}
            {(f.serie || f.folio) && (
              <p className="text-xs text-muted">
                Serie {f.serie ?? "—"} · Folio {f.folio ?? "—"}
                {f.fechaTimbrado && <> · {formatoFechaTimbrado(f.fechaTimbrado)}</>}
              </p>
            )}
          </div>
        </Link>
      ),
    },
    { key: "emisor", header: "Emisor", render: (f) => <span className="text-ink-soft">{f.emisorNombre ?? "—"}</span> },
    { key: "receptor", header: "Receptor", render: (f) => <span className="text-ink-soft">{f.receptorNombre ?? "—"}</span> },
    {
      key: "total",
      header: "Total",
      align: "right",
      render: (f) => (
        <span className="font-medium text-ink">{f.total ? formatoMoneda.format(Number(f.total)) : "—"}</span>
      ),
    },
    {
      key: "saldo",
      header: "Saldo",
      align: "right",
      render: (f) => {
        if (!f.cobranza) return <span className="text-muted">—</span>;
        if (!tieneSaldo(f)) return <span className="text-xs font-semibold text-emerald-600">Pagada</span>;
        return (
          <div>
            <p className="font-medium text-ink">{formatoMoneda.format(f.cobranza.saldo)}</p>
            {puedeGestionar && (
              <Link
                href={`${ROUTES.facturacion}/pagos/nuevo?contacto=${f.cobranza.idContacto}&factura=${f.id}`}
                className="text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300"
              >
                Abonar
              </Link>
            )}
          </div>
        );
      },
    },
    {
      key: "estado",
      header: "Estado",
      render: (f) => {
        const Icono = ICONO_POR_ESTADO[f.estado];
        return (
          <StatusBadge tone={TONE_POR_ESTADO[f.estado]} icon={<Icono className="h-3 w-3" />}>
            {ETIQUETA_POR_ESTADO[f.estado]}
          </StatusBadge>
        );
      },
    },
    {
      key: "acciones",
      header: "",
      align: "right",
      render: (f) => <FacturaAccionesMenu factura={f} puedeGestionar={puedeGestionar} cobranza={f.cobranza} />,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile icon={Wallet} label="Facturado" value={formatoMoneda.format(resumen.facturado)} accent="from-brand-400 to-aurora-500" />
        <StatTile icon={CheckCircle2} label="Timbradas" value={resumen.timbradas} accent="from-emerald-400 to-brand-500" />
        <StatTile icon={Pencil} label="Borradores" value={resumen.borradores} accent="from-sky-soft to-brand-400" />
        <StatTile icon={Ban} label="Canceladas" value={resumen.canceladas} accent="from-slate-400 to-slate-500" />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative sm:max-w-xs sm:flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por cliente o folio fiscal"
            className="w-full rounded-full border border-line bg-surface py-2.5 pl-10 pr-4 text-sm text-ink outline-none transition-colors placeholder:text-muted focus:border-brand-400"
          />
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <ButtonGroup
          aria-label="Filtrar por estado"
          value={filtro}
          onChange={setFiltro}
          options={FILTROS.map((f) => ({ ...f, count: conteoPorFiltro[f.value] }))}
        />
        <div className="flex items-center gap-2 text-sm text-muted">
          <DateField
            size="sm"
            className="h-10"
            value={desde}
            onChange={setDesde}
            min={FECHA_MINIMA_OPERACION}
            max={todayISO()}
            aria-label="Desde"
          />
          <span>—</span>
          <DateField
            size="sm"
            className="h-10"
            value={hasta}
            onChange={setHasta}
            min={FECHA_MINIMA_OPERACION}
            max={todayISO()}
            aria-label="Hasta"
          />
        </div>
      </div>

      {filtro === "por-cobrar" && (
        <p className="text-sm text-ink-soft">
          Total por cobrar: <strong className="text-ink">{formatoMoneda.format(totalPorCobrar)}</strong>. Incluye todas
          las facturas a crédito con saldo, sin importar el periodo elegido.
        </p>
      )}

      <DataTable
        columns={columns}
        data={paginacion.visibles}
        getRowKey={(f) => f.id}
        emptyState={
          <EmptyState
            icon={FileText}
            title={facturas.length === 0 ? "Aún no hay facturas" : "Sin resultados"}
            description={
              facturas.length === 0
                ? "Cuando emitas tu primera factura, aparecerá aquí."
                : "Ajusta la búsqueda o los filtros para ver más resultados."
            }
          />
        }
      />
      <Paginacion paginacion={paginacion} unidad="facturas" />
    </div>
  );
}
