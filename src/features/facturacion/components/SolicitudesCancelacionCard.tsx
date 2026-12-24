"use client";

import { useState } from "react";
import Link from "next/link";
import { BellRing, CalendarClock } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { Paginacion } from "@/components/ui/Paginacion";
import { StatusBadge, type StatusTone } from "@/components/ui/StatusBadge";
import { ROUTES } from "@/config/routes";
import { usePaginacion } from "@/hooks/usePaginacion";
import type { ProgramacionCancelaciones, SolicitudCancelacion } from "../types";
import { ProgramacionCancelacionesModal } from "./ProgramacionCancelacionesModal";

const TAMANOS = [10];
const ZONA = "America/Mexico_City";
const formatoMoneda = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
const formatoFecha = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeZone: ZONA });
const formatoFechaHora = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: ZONA });

const ESTATUS: Record<string, { tono: StatusTone; texto: string }> = {
  solicitada: { tono: "warning", texto: "En espera" },
  plazo_vencido: { tono: "warning", texto: "Plazo vencido" },
  cancelada: { tono: "success", texto: "Aceptada" },
  rechazada: { tono: "danger", texto: "Rechazada" },
};

const NOMBRE_TIPO: Record<SolicitudCancelacion["tipo"], string> = {
  factura: "Factura",
  nota: "Nota de crédito",
  pago: "Complemento de pago",
};

const NOMBRE_DIA = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

/** El acuse trae hora local del centro sin zona: solo importa el día, y al mediodía UTC no se recorre. */
function diaDelAcuse(fecha: string | null): string {
  const dia = fecha?.slice(0, 10);
  return dia && /^\d{4}-\d{2}-\d{2}$/.test(dia) ? formatoFecha.format(new Date(`${dia}T12:00:00Z`)) : "—";
}

function resumenHorario({ activo, hora, dias }: ProgramacionCancelaciones): string {
  if (!activo) return "Revisión automática desactivada";
  // Semana de lunes a domingo, como en el resto de la configuración.
  const orden = [1, 2, 3, 4, 5, 6, 0].filter((d) => dias.includes(d));
  const cuando = orden.length === 7 ? "todos los días" : orden.map((d) => NOMBRE_DIA[d]).join(", ");
  return `Revisión automática ${cuando} a las ${hora}`;
}

function resumenUltima(ultima: ProgramacionCancelaciones["ultima"]): string | null {
  if (!ultima) return null;
  const cuando = `Última revisión: ${formatoFechaHora.format(new Date(ultima.fecha))}`;
  if (ultima.revisadas === 0) return `${cuando} · sin solicitudes en espera`;
  const errores = ultima.errores > 0 ? `, ${ultima.errores} sin respuesta del SAT` : "";
  return `${cuando} · consultadas: ${ultima.revisadas}, con cambio: ${ultima.actualizadas}${errores}`;
}

const COLUMNAS: DataTableColumn<SolicitudCancelacion>[] = [
  {
    key: "documento",
    header: "Documento",
    render: (s) => (
      <Link
        href={s.tipo === "pago" ? `${ROUTES.facturacion}/pagos/${s.id}` : `${ROUTES.facturacion}/${s.id}`}
        className="font-semibold text-brand-700 hover:underline dark:text-brand-300"
      >
        {[s.serie, s.folio].filter((v) => v !== null && v !== "").join("-") || "Sin folio"}
        <span className="block text-xs font-normal text-muted">{NOMBRE_TIPO[s.tipo]}</span>
      </Link>
    ),
  },
  { key: "cliente", header: "Cliente", className: "min-w-40 text-ink", render: (s) => s.receptorNombre ?? "—" },
  {
    key: "total",
    header: "Total",
    align: "right",
    className: "tabular-nums text-ink",
    render: (s) => (s.total === null ? "—" : formatoMoneda.format(s.total)),
  },
  {
    key: "solicitada",
    header: "Solicitada",
    className: "whitespace-nowrap text-ink-soft",
    render: (s) => diaDelAcuse(s.solicitadaEl),
  },
  {
    key: "respuesta",
    header: "Respuesta",
    className: "whitespace-nowrap text-ink-soft",
    render: (s) => (s.resueltaEl ? formatoFecha.format(new Date(s.resueltaEl)) : "—"),
  },
  {
    key: "estatus",
    header: "Estado",
    render: (s) => {
      const estatus = ESTATUS[s.estatus] ?? { tono: "neutral" as const, texto: s.estatus };
      return (
        <>
          <StatusBadge tone={estatus.tono}>{estatus.texto}</StatusBadge>
          {s.detalleSat && <span className="mt-1 block text-xs text-muted">SAT: {s.detalleSat}</span>}
        </>
      );
    },
  },
];

/** Solicitudes de cancelación en espera o resueltas hace poco, con el horario de su revisión automática. */
export function SolicitudesCancelacionCard({
  solicitudes,
  programacion,
  puedeGestionar,
}: {
  solicitudes: SolicitudCancelacion[];
  programacion: ProgramacionCancelaciones;
  puedeGestionar: boolean;
}) {
  const [configurando, setConfigurando] = useState(false);
  const paginacion = usePaginacion(solicitudes, TAMANOS);
  const ultima = resumenUltima(programacion.ultima);

  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <BellRing className="h-4 w-4 shrink-0 text-brand-600" />
          Solicitudes de cancelación
        </span>
      }
      description={
        <>
          {resumenHorario(programacion)}
          {ultima && <span className="block text-xs">{ultima}</span>}
        </>
      }
      action={
        puedeGestionar && (
          <button
            type="button"
            onClick={() => setConfigurando(true)}
            className="inline-flex items-center gap-2 rounded-full border border-line px-3.5 py-2 text-xs font-semibold text-ink-soft transition-colors hover:border-brand-300 hover:text-brand-700 dark:hover:text-brand-300"
          >
            <CalendarClock className="h-4 w-4" />
            Configurar
          </button>
        )
      }
      footer={paginacion.aplica ? <Paginacion paginacion={paginacion} unidad="solicitudes" /> : undefined}
      bodyClassName="p-0"
    >
      <DataTable
        columns={COLUMNAS}
        data={paginacion.visibles}
        getRowKey={(s) => s.id}
        className="rounded-none border-0 shadow-none"
        emptyState={
          <p className="px-5 py-8 text-center text-sm text-muted">
            No hay solicitudes de cancelación en espera ni respuestas de los últimos 90 días.
          </p>
        }
      />
      {configurando && (
        <ProgramacionCancelacionesModal programacion={programacion} onClose={() => setConfigurando(false)} />
      )}
    </Card>
  );
}
