"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Banknote, BellRing, FileCode2, FileDown, Mail, MoreVertical, ReceiptText, RefreshCw } from "lucide-react";
import { ROUTES } from "@/config/routes";
import { admiteCobro, type FacturaConsultaItem, type FacturaListItem } from "../types";
import { EnviarCorreoModal } from "./EnviarCorreoModal";
import { RecordatorioPagoModal } from "./RecordatorioPagoModal";
import { RecurrirFacturaModal } from "./RecurrirFacturaModal";

const MENU_WIDTH_PX = 208; // w-52
const MENU_HEIGHT_ESTIMATE_PX = 320;

/**
 * Descargar XML, enviar por correo y recurrir requieren la factura ya
 * timbrada (el propio endpoint de XML y los use cases lo exigen); descargar
 * PDF sí funciona sobre un borrador. Enviar y recurrir además requieren
 * permiso de gestión, igual que antes.
 *
 * El panel se renderiza en un portal a `document.body` (mismo patrón que
 * `SearchableSelect`): dentro de la fila quedaba recortado por el
 * `overflow-hidden`/`overflow-x-auto` de `DataTable`, sin importar el
 * z-index — y ese recorte es intencional ahí para las esquinas redondeadas
 * de la tabla, así que no se toca ese componente compartido.
 */
export function FacturaAccionesMenu({
  factura,
  puedeGestionar,
  conRecurrir = true,
  cobranza = null,
  documento = "factura",
}: {
  factura: FacturaListItem;
  puedeGestionar: boolean;
  /** `false` deja el menú en correo y descargas (p. ej. en "Timbradas recientemente"). */
  conRecurrir?: boolean;
  /** Con saldo pendiente agrega "Registrar pago" y "Enviar recordatorio". */
  cobranza?: FacturaConsultaItem["cobranza"];
  documento?: "factura" | "nota de crédito";
}) {
  const [open, setOpen] = useState(false);
  const [posicion, setPosicion] = useState<{ left: number; top?: number; bottom?: number } | null>(null);
  const [mounted, setMounted] = useState(false);
  const [correoAbierto, setCorreoAbierto] = useState(false);
  const [recordatorioAbierto, setRecordatorioAbierto] = useState(false);
  const [recurrirAbierto, setRecurrirAbierto] = useState(false);
  const disparadorRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (disparadorRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    // Cierra en scroll (fuera del propio panel) en vez de reposicionar: el
    // panel es `position: fixed` con coordenadas calculadas al abrir, así
    // que si la fila se desplaza (scroll de la tabla o de la página) queda
    // desalineado si no se cierra.
    const onScroll = (e: Event) => {
      if (panelRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open]);

  const toggleOpen = () => {
    if (!open && disparadorRef.current) {
      const rect = disparadorRef.current.getBoundingClientRect();
      const espacioAbajo = window.innerHeight - rect.bottom;
      const abrirHaciaArriba = espacioAbajo < MENU_HEIGHT_ESTIMATE_PX;
      setPosicion({
        left: Math.max(8, rect.right - MENU_WIDTH_PX),
        top: abrirHaciaArriba ? undefined : rect.bottom + 4,
        bottom: abrirHaciaArriba ? window.innerHeight - rect.top + 4 : undefined,
      });
    }
    setOpen((v) => !v);
  };

  const puedeXmlCorreo = factura.estado !== "borrador";
  const puedeRecurrir = conRecurrir && puedeGestionar && factura.estado === "timbrada" && !factura.esGlobal;
  const puedeAcreditar =
    documento === "factura" &&
    puedeGestionar &&
    factura.estado === "timbrada" &&
    admiteCobro(factura.estatusCancelacion);
  const puedeCorreo = puedeGestionar && puedeXmlCorreo;
  const porCobrar = puedeGestionar && cobranza !== null && cobranza.saldo > 0 ? cobranza : null;

  return (
    <div className="relative inline-block text-left">
      <button
        ref={disparadorRef}
        type="button"
        onClick={toggleOpen}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Acciones"
        className="grid h-8 w-8 place-items-center rounded-full border border-line text-ink-soft transition-colors hover:border-brand-300 hover:text-brand-700 disabled:opacity-60 dark:hover:text-brand-300"
      >
        <MoreVertical className="h-4 w-4" />
      </button>

      {open &&
        mounted &&
        posicion &&
        createPortal(
          <div
            ref={panelRef}
            role="menu"
            style={{ position: "fixed", left: posicion.left, top: posicion.top, bottom: posicion.bottom }}
            className="z-[110] w-52 overflow-hidden rounded-xl border border-line bg-surface shadow-glow"
          >
            {porCobrar && (
              <div className="border-b border-line">
                <Link
                  href={`${ROUTES.facturacion}/pagos/nuevo?contacto=${porCobrar.idContacto}&factura=${factura.id}`}
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-medium text-ink transition-colors hover:bg-cloud"
                >
                  <Banknote className="h-4 w-4 text-muted" />
                  Registrar pago
                </Link>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    setRecordatorioAbierto(true);
                  }}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-medium text-ink transition-colors hover:bg-cloud"
                >
                  <BellRing className="h-4 w-4 text-muted" />
                  Enviar recordatorio
                </button>
              </div>
            )}
            {puedeCorreo && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  setCorreoAbierto(true);
                }}
                className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-medium text-ink transition-colors hover:bg-cloud"
              >
                <Mail className="h-4 w-4 text-muted" />
                Enviar por correo
              </button>
            )}
            <div className={puedeCorreo ? "border-t border-line" : undefined}>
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
              {puedeXmlCorreo && (
                <a
                  href={`${ROUTES.facturacion}/${factura.id}/xml`}
                  download
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-medium text-ink transition-colors hover:bg-cloud"
                >
                  <FileCode2 className="h-4 w-4 text-muted" />
                  Descargar XML
                </a>
              )}
            </div>
            {puedeAcreditar && (
              <Link
                href={`${ROUTES.nuevaNotaCredito}?factura=${factura.id}`}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex w-full items-center gap-2.5 border-t border-line px-3.5 py-2.5 text-left text-sm font-medium text-ink transition-colors hover:bg-cloud"
              >
                <ReceiptText className="h-4 w-4 text-muted" />
                Nota de crédito
              </Link>
            )}
            {puedeRecurrir && (
              <div className="border-t border-line">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    setRecurrirAbierto(true);
                  }}
                  title="Crea una nueva factura independiente con los mismos datos, para el siguiente periodo"
                  className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-medium text-brand-700 transition-colors hover:bg-brand-500/10 dark:text-brand-300"
                >
                  <RefreshCw className="h-4 w-4" />
                  Recurrir factura
                </button>
              </div>
            )}
          </div>,
          document.body,
        )}

      <EnviarCorreoModal
        open={correoAbierto}
        idFactura={factura.id}
        documento={documento}
        onClose={() => setCorreoAbierto(false)}
      />
      {porCobrar && (
        <RecordatorioPagoModal
          open={recordatorioAbierto}
          idFactura={factura.id}
          onClose={() => setRecordatorioAbierto(false)}
        />
      )}
      <RecurrirFacturaModal open={recurrirAbierto} idFactura={factura.id} onClose={() => setRecurrirAbierto(false)} />
    </div>
  );
}
