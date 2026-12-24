"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Ban,
  Banknote,
  BellRing,
  CheckCircle2,
  ChevronDown,
  Eye,
  EyeOff,
  FileCode2,
  FileDown,
  FileText,
  Loader2,
  Mail,
  ReceiptText,
  RefreshCw,
  Repeat,
  SearchCheck,
  Trash2,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ROUTES } from "@/config/routes";
import { describirPeriodoGlobal } from "@/lib/cfdi/global";
import { totalesFactura } from "@/lib/cfdi/impuestos";
import { TotalesDesglose } from "./TotalesDesglose";
import { notifyError, notifySuccess } from "@/lib/toast";
import { verificarEstatusCancelacionAction } from "../actions";
import { admiteCobro, cancelacionPorConfirmar, type FacturaDetalle, type FacturaResumenRelacion, type NotaAplicada, type PagoAplicado } from "../types";
import { CancelarFacturaModal } from "./CancelarFacturaModal";
import { ConceptosTabla } from "./ConceptosTabla";
import { EliminarBorradorModal } from "./EliminarBorradorModal";
import { EnviarCorreoModal } from "./EnviarCorreoModal";
import { FacturaGlobalForm } from "./FacturaGlobalForm";
import { NotaCreditoBorrador } from "./NotaCreditoBorrador";
import { NotasAplicadasCard } from "./NotasAplicadasCard";
import { FacturaForm } from "./FacturaForm";
import { PdfPreviewPanel, PdfToggleButton } from "./PdfViewer";
import { RecordatorioPagoModal } from "./RecordatorioPagoModal";
import { RecurrirFacturaModal } from "./RecurrirFacturaModal";
import { RefacturarModal } from "./RefacturarModal";

const AVISO_CANCELACION: Record<string, string> = {
  solicitada: "Cancelación en proceso: pendiente de que el receptor la acepte o rechace (o venzan 72 h).",
  rechazada: "El receptor rechazó una solicitud de cancelación previa. El comprobante sigue vigente.",
  plazo_vencido: "Venció el plazo sin respuesta del receptor. El SAT lo reportaba vigente en la última consulta; verifica su estatus.",
};

const formatoMoneda = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

function BannerRelacion({ facturaOriginal, esNota }: { facturaOriginal: FacturaResumenRelacion; esNota: boolean }) {
  const Icono = esNota ? ReceiptText : Repeat;
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-brand-200 bg-brand-50/60 px-3.5 py-3 dark:border-brand-800 dark:bg-brand-900/20">
      <Icono className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
      <p className="text-sm text-ink">
        {esNota ? "Acredita la factura" : "Sustituye al folio fiscal"}{" "}
        <Link href={`${ROUTES.facturacion}/${facturaOriginal.id}`} className="font-mono font-medium text-brand-700 hover:underline dark:text-brand-300">
          {facturaOriginal.folioFiscal}
        </Link>
        .
      </p>
    </div>
  );
}

export function FacturaDetalleView({
  factura,
  puedeGestionar,
  saldoPendiente = null,
  pagosAplicados = [],
  facturaOriginal = null,
  sustitutoTimbrado = null,
  notasAplicadas = [],
}: {
  factura: FacturaDetalle;
  puedeGestionar: boolean;
  /** `null` si la factura no es PPD o no está timbrada; un número (0 incluido) si aplica. */
  saldoPendiente?: number | null;
  pagosAplicados?: PagoAplicado[];
  /** La factura a la que esta sustituye (o acredita, si es una nota de crédito), si `factura.cfdiRelacionado` está resuelto. */
  facturaOriginal?: FacturaResumenRelacion | null;
  /** El sustituto YA TIMBRADO de esta factura, si ya se refacturó y timbró (habilita cancelar con motivo 01). */
  sustitutoTimbrado?: FacturaResumenRelacion | null;
  /** Notas de crédito vivas de esta factura. */
  notasAplicadas?: NotaAplicada[];
}) {
  const router = useRouter();
  const [eliminando, setEliminando] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const [enviandoCorreo, setEnviandoCorreo] = useState(false);
  const [refacturarAbierto, setRefacturarAbierto] = useState(false);
  const [recordatorioAbierto, setRecordatorioAbierto] = useState(false);
  const [recurrirAbierto, setRecurrirAbierto] = useState(false);
  const [verificando, setVerificando] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [verPdf, setVerPdf] = useState(false);
  const pdfSrc = `${ROUTES.facturacion}/${factura.id}/pdf`;

  const verificarEstatusCancelacion = () => {
    setVerificando(true);
    startTransition(async () => {
      const result = await verificarEstatusCancelacionAction(factura.id);
      setVerificando(false);
      if (!result.ok) {
        notifyError(result.error);
        return;
      }
      notifySuccess(result.mensaje);
      router.refresh();
    });
  };

  const esNota = factura.tipo === "egreso";
  const documento = esNota ? "nota de crédito" : "factura";

  if (factura.estado === "borrador") {
    return (
      <div className="space-y-5">
        {facturaOriginal && <BannerRelacion facturaOriginal={facturaOriginal} esNota={esNota} />}
        {esNota ? (
          <NotaCreditoBorrador nota={factura} puedeGestionar={puedeGestionar} />
        ) : factura.esGlobal ? (
          <FacturaGlobalForm initial={factura} />
        ) : (
          <FacturaForm mode="edit" initial={factura} />
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <PdfToggleButton abierto={verPdf} onToggle={() => setVerPdf((v) => !v)} label="Vista previa PDF" />
          {puedeGestionar && (
            <button
              type="button"
              onClick={() => setEliminando(true)}
              className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium text-red-500 transition-colors hover:bg-red-500/10"
            >
              <Trash2 className="h-4 w-4" />
              Eliminar borrador
            </button>
          )}
        </div>
        {verPdf && <PdfPreviewPanel src={pdfSrc} />}
        <EliminarBorradorModal open={eliminando} idFactura={factura.id} onClose={() => setEliminando(false)} destino={esNota ? ROUTES.notasCredito : undefined} />
      </div>
    );
  }

  // El IVA se deriva del total ya timbrado menos la suma de los conceptos
  // más lo retenido (en vez de recalcularlo aquí) para que Importe + IVA −
  // Retenciones cuadre siempre exacto con el Total.
  const importe = factura.conceptos.reduce((acc, c) => acc + c.importe, 0);
  const { retencionIsr, retencionIva } = totalesFactura(factura.conceptos);
  const retenciones = retencionIsr + retencionIva;
  const iva = factura.total !== null ? Number(factura.total) - importe + retenciones : null;

  return (
    <div className="space-y-5">
      <Card bodyClassName="p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span
              aria-hidden
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-400 to-aurora-500 text-white"
            >
              <FileText className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Folio fiscal (UUID)</p>
              <p className="break-all font-mono text-sm font-medium text-ink">{factura.folioFiscal ?? "—"}</p>
            </div>
          </div>
          <StatusBadge
            tone={factura.estado === "cancelada" ? "danger" : "brand"}
            icon={factura.estado === "cancelada" ? <Ban className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
            className="px-3 py-1"
          >
            {factura.estado === "cancelada" ? "Cancelada" : "Timbrada"}
          </StatusBadge>
        </div>

        <div className="mt-5 grid gap-4 border-t border-line pt-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Emisor</p>
            <p className="mt-0.5 text-ink">{factura.emisorNombre ?? "—"}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Receptor</p>
            <p className="mt-0.5 text-ink">{factura.receptorNombre ?? "—"}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Serie / Folio</p>
            <p className="mt-0.5 text-ink">
              {factura.serie ?? "—"} / {factura.folio ?? "—"}
            </p>
          </div>
          {factura.global && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Periodo que ampara</p>
              <p className="mt-0.5 text-ink">{describirPeriodoGlobal(factura.global)}</p>
            </div>
          )}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Fecha de timbrado</p>
            <p className="mt-0.5 text-ink">{factura.fechaTimbrado ?? "—"}</p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-3 rounded-xl border border-line bg-cloud/40 px-4 py-3">
          <div className="min-w-28 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Importe</p>
            <p className="mt-0.5 font-medium text-ink">{formatoMoneda.format(importe)}</p>
          </div>
          <div className="min-w-28 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">IVA</p>
            <p className="mt-0.5 font-medium text-ink">{iva !== null ? formatoMoneda.format(iva) : "—"}</p>
          </div>
          {retenciones > 0 && (
            <div className="min-w-28 flex-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Retenciones</p>
              <p className="mt-0.5 font-medium text-ink">{formatoMoneda.format(-retenciones)}</p>
            </div>
          )}
          <div className="min-w-28 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Total</p>
            <p className="mt-0.5 font-bold text-ink">{factura.total ? formatoMoneda.format(Number(factura.total)) : "—"}</p>
          </div>
        </div>

        {factura.estatusCancelacion && AVISO_CANCELACION[factura.estatusCancelacion] && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-sunrise-400/30 bg-sunrise-300/20 px-3.5 py-3 dark:bg-sunrise-400/10">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-sunrise-500" />
            <div className="flex-1">
              <p className="text-sm text-ink">{AVISO_CANCELACION[factura.estatusCancelacion]}</p>
              {puedeGestionar && cancelacionPorConfirmar(factura.estatusCancelacion) && (
                <button
                  type="button"
                  disabled={verificando || isPending}
                  onClick={verificarEstatusCancelacion}
                  className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 transition-colors hover:text-brand-800 disabled:opacity-60 dark:text-brand-300 dark:hover:text-brand-200"
                >
                  {verificando ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <SearchCheck className="h-3.5 w-3.5" />}
                  Verificar estatus ante el SAT
                </button>
              )}
            </div>
          </div>
        )}

        {facturaOriginal && <div className="mt-4"><BannerRelacion facturaOriginal={facturaOriginal} esNota={esNota} /></div>}

        {sustitutoTimbrado && factura.estado === "timbrada" && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-sunrise-400/30 bg-sunrise-300/20 px-3.5 py-3 dark:bg-sunrise-400/10">
            <Repeat className="mt-0.5 h-4 w-4 shrink-0 text-sunrise-500" />
            <p className="text-sm text-ink">
              Ya existe un sustituto timbrado ({" "}
              <Link href={`${ROUTES.facturacion}/${sustitutoTimbrado.id}`} className="font-mono font-medium text-brand-700 hover:underline dark:text-brand-300">
                {sustitutoTimbrado.folioFiscal}
              </Link>
              {" "}). Puedes cancelar esta factura con el motivo de sustitución.
            </p>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <FacturaAccionesMenu
            factura={factura}
            puedeGestionar={puedeGestionar}
            sustitutoTimbrado={sustitutoTimbrado}
            verPdf={verPdf}
            onToggleVerPdf={() => setVerPdf((v) => !v)}
            onRefacturar={() => setRefacturarAbierto(true)}
            onRecurrir={() => setRecurrirAbierto(true)}
            onCancelar={() => setCancelando(true)}
          />
          {puedeGestionar && (
            <button
              type="button"
              onClick={() => setEnviandoCorreo(true)}
              className="inline-flex items-center gap-2 rounded-full bg-brand-700 px-5 py-2.5 text-sm font-semibold text-white shadow-glow transition-colors hover:bg-brand-800 dark:bg-brand-600 dark:text-brand-950 dark:hover:bg-brand-500"
            >
              <Mail className="h-4 w-4" />
              Enviar por correo
            </button>
          )}
        </div>
      </Card>

      {verPdf && <PdfPreviewPanel src={pdfSrc} />}

      {saldoPendiente !== null && (
        <Card bodyClassName="p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-sunrise-300 to-sunrise-500 text-white">
                <Banknote className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">Saldo pendiente</p>
                <p className="mt-0.5 font-display text-xl font-bold text-ink">{formatoMoneda.format(saldoPendiente)}</p>
              </div>
            </div>
            {/* Con una cancelación por resolver, `crearBorradorPago` rechazaría el pago. */}
            {puedeGestionar && saldoPendiente > 0 && admiteCobro(factura.estatusCancelacion) && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRecordatorioAbierto(true)}
                  className="inline-flex items-center gap-2 rounded-full border border-line px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-brand-300 hover:text-brand-700 dark:hover:text-brand-300"
                >
                  <BellRing className="h-4 w-4" />
                  Enviar recordatorio
                </button>
                <Link
                  href={`${ROUTES.facturacion}/pagos/nuevo?contacto=${factura.idContactoFacturacion}&factura=${factura.id}`}
                  className="inline-flex items-center gap-2 rounded-full bg-brand-700 px-5 py-2.5 text-sm font-semibold text-white shadow-glow transition-colors hover:bg-brand-800 dark:bg-brand-600 dark:text-brand-950 dark:hover:bg-brand-500"
                >
                  <Banknote className="h-4 w-4" />
                  Registrar pago
                </Link>
              </div>
            )}
          </div>

          {pagosAplicados.length > 0 && (
            <div className="mt-4 divide-y divide-line border-t border-line">
              {pagosAplicados.map((p) => (
                <Link
                  key={p.idPago}
                  href={`${ROUTES.facturacion}/pagos/${p.idPago}`}
                  className="flex items-center justify-between gap-3 py-2.5 text-sm hover:text-brand-700 dark:hover:text-brand-300"
                >
                  <span className="font-mono text-xs text-muted">{p.folioFiscal}</span>
                  <span className="text-muted">{p.fechaPago}</span>
                  <span className="font-medium text-ink">{formatoMoneda.format(p.impPagado)}</span>
                </Link>
              ))}
            </div>
          )}
        </Card>
      )}

      {notasAplicadas.length > 0 && <NotasAplicadasCard notas={notasAplicadas} />}

      <Card title="Conceptos" bodyClassName="p-5">
        <ConceptosTabla conceptos={factura.conceptos} />
        <TotalesDesglose conceptos={factura.conceptos} />
      </Card>

      <RecordatorioPagoModal
        open={recordatorioAbierto}
        idFactura={factura.id}
        onClose={() => setRecordatorioAbierto(false)}
      />
      <CancelarFacturaModal
        open={cancelando}
        idFactura={factura.id}
        onClose={() => setCancelando(false)}
        motivoInicial={sustitutoTimbrado ? "01" : "02"}
        folioSustitucionInicial={sustitutoTimbrado?.folioFiscal ?? ""}
        documento={documento}
      />
      <EnviarCorreoModal
        open={enviandoCorreo}
        idFactura={factura.id}
        documento={documento}
        onClose={() => setEnviandoCorreo(false)}
      />
      <RefacturarModal open={refacturarAbierto} idFactura={factura.id} onClose={() => setRefacturarAbierto(false)} />
      <RecurrirFacturaModal open={recurrirAbierto} idFactura={factura.id} onClose={() => setRecurrirAbierto(false)} />
    </div>
  );
}

/**
 * Consolida Ver PDF / Descargar XML / Refacturar / Recurrir / Cancelar en un
 * solo dropdown — con todas como botones sueltos la barra de acciones se
 * volvía invasiva. "Enviar por correo" queda fuera, visible por separado,
 * por ser la acción más utilizada; "Cancelar factura" va al final del menú
 * por ser destructiva.
 */
function FacturaAccionesMenu({
  factura,
  puedeGestionar,
  sustitutoTimbrado,
  verPdf,
  onToggleVerPdf,
  onRefacturar,
  onRecurrir,
  onCancelar,
}: {
  factura: FacturaDetalle;
  puedeGestionar: boolean;
  sustitutoTimbrado: FacturaResumenRelacion | null;
  verPdf: boolean;
  onToggleVerPdf: () => void;
  onRefacturar: () => void;
  onRecurrir: () => void;
  onCancelar: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const esNota = factura.tipo === "egreso";
  const puedeRefacturar = !esNota && puedeGestionar && factura.estado === "timbrada" && !sustitutoTimbrado;
  const puedeRecurrir = !esNota && !factura.esGlobal && puedeGestionar && factura.estado === "timbrada";
  const puedeAcreditar =
    !esNota && puedeGestionar && factura.estado === "timbrada" && admiteCobro(factura.estatusCancelacion);

  return (
    <div ref={ref} className="relative inline-block text-left">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="inline-flex items-center gap-2 rounded-full bg-brand-700 px-5 py-2.5 text-sm font-semibold text-white shadow-glow transition-colors hover:bg-brand-800 dark:bg-brand-600 dark:text-brand-950 dark:hover:bg-brand-500"
      >
        Acciones
        <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute left-0 top-full z-20 mt-2 w-64 overflow-hidden rounded-xl border border-line bg-surface shadow-glow"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onToggleVerPdf();
            }}
            className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-medium text-ink transition-colors hover:bg-cloud"
          >
            {verPdf ? <EyeOff className="h-4 w-4 text-muted" /> : <Eye className="h-4 w-4 text-muted" />}
            {verPdf ? "Ocultar PDF" : "Ver PDF"}
          </button>
          <a
            href={`${ROUTES.facturacion}/${factura.id}/pdf`}
            download
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-medium text-ink transition-colors hover:bg-cloud"
          >
            <FileDown className="h-4 w-4 text-muted" />
            Descargar PDF
          </a>
          <a
            href={`${ROUTES.facturacion}/${factura.id}/xml`}
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-medium text-ink transition-colors hover:bg-cloud"
          >
            <FileCode2 className="h-4 w-4 text-muted" />
            Descargar XML
          </a>
          {(puedeRefacturar || puedeRecurrir || puedeAcreditar) && (
            <div className="border-t border-line">
              {puedeAcreditar && (
                <Link
                  href={`${ROUTES.nuevaNotaCredito}?factura=${factura.id}`}
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  title="Devuelve o descuenta parte de esta factura sin cancelarla"
                  className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-medium text-brand-700 transition-colors hover:bg-brand-500/10 dark:text-brand-300"
                >
                  <ReceiptText className="h-4 w-4" />
                  Nota de crédito
                </Link>
              )}
              {puedeRecurrir && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    onRecurrir();
                  }}
                  title="Crea una nueva factura independiente con los mismos datos, para el siguiente periodo"
                  className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-medium text-brand-700 transition-colors hover:bg-brand-500/10 dark:text-brand-300"
                >
                  <RefreshCw className="h-4 w-4" />
                  Recurrir factura
                </button>
              )}
              {puedeRefacturar && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    onRefacturar();
                  }}
                  title="Corrige esta factura: crea un borrador sustituto ligado a ella (CFDI relacionado). Al timbrarlo, podrás cancelar esta con el motivo de sustitución"
                  className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-medium text-brand-700 transition-colors hover:bg-brand-500/10 dark:text-brand-300"
                >
                  <Repeat className="h-4 w-4" />
                  Refacturar
                </button>
              )}
            </div>
          )}
          {puedeGestionar && factura.estado === "timbrada" && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onCancelar();
              }}
              className="flex w-full items-center gap-2.5 border-t border-line px-3.5 py-2.5 text-left text-sm font-medium text-red-500 transition-colors hover:bg-red-500/10"
            >
              <Ban className="h-4 w-4" />
              Cancelar {esNota ? "nota de crédito" : "factura"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
