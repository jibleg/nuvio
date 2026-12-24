import { consultarEstatusSat } from "@/lib/finkok/cancel";
import { credencialesFinkok } from "@/lib/finkok/credenciales";
import { resolverCancelacion } from "../repositories/cancelaciones-repository";
import { getFacturaDetalle } from "../repositories/facturas-repository";
import { getPagoDetalle } from "../repositories/pagos-repository";
import { cancelacionPorConfirmar, type CancelarResult } from "../types";

export type VerificacionResult = { ok: true; estatus: string; cambio: boolean } | { ok: false; error: string };

const MENSAJE_ESTATUS: Record<string, string> = {
  cancelada: "El comprobante ya quedó cancelado ante el SAT.",
  solicitada: "Sigue en proceso: el receptor aún no responde y no ha vencido el plazo de 72 horas.",
  rechazada: "El receptor rechazó la cancelación. El comprobante sigue vigente.",
  plazo_vencido: "Venció el plazo sin respuesta del receptor. El SAT aún reporta vigente el comprobante.",
};

/** Mismo criterio que `cancelar-factura.ts`, sin el acuse de un `cancel` recién hecho (aquí solo re-consultamos). */
function estatusFinal(sat: { estado: string | null; estatusCancelacion: string | null }): string {
  const estado = sat.estado ?? "";
  const ec = sat.estatusCancelacion ?? "";
  if (/cancelad/i.test(estado)) return "cancelada";
  if (/rechaz/i.test(ec)) return "rechazada";
  if (/plazo vencido/i.test(ec)) return "plazo_vencido";
  return "solicitada";
}

/**
 * Vuelve a consultar ante el SAT (vía `get_sat_status`, sin re-solicitar la
 * cancelación ni firmar nada con el CSD) el estatus real de una cancelación
 * que quedó sin confirmar — para saber si el receptor ya aceptó/rechazó, o si
 * venció el plazo de 72 horas — y guarda el cambio con su bitácora. La usan el
 * botón "Verificar estatus ante el SAT" y la revisión diaria
 * (`revisar-cancelaciones.ts`).
 *
 * `idDocumento` puede ser una factura o un complemento de pago (misma fila
 * de `cfdi.factura`, distinguida por `idTipoComprobante`) — se prueba
 * primero como factura y, si no aparece, como pago.
 */
export async function verificarDocumento(idDocumento: number, idCliente: number): Promise<VerificacionResult> {
  const facturaDetalle = await getFacturaDetalle(idDocumento, idCliente);
  const pagoDetalle = facturaDetalle ? null : await getPagoDetalle(idDocumento, idCliente);
  const detalle = facturaDetalle ?? pagoDetalle;
  if (!detalle) return { ok: false, error: "Documento no encontrado." };
  if (!detalle.estatusCancelacion || !cancelacionPorConfirmar(detalle.estatusCancelacion)) {
    return { ok: false, error: "Este documento no tiene una cancelación por confirmar." };
  }
  if (!detalle.folioFiscal || !detalle.emisorRfc || !detalle.receptorRfc) {
    return { ok: false, error: "Faltan datos del comprobante para consultar su estatus." };
  }
  if (!detalle.ambienteTimbrado) {
    return { ok: false, error: "No se pudo determinar el ambiente en el que se timbró este comprobante." };
  }

  const sat = await consultarEstatusSat(credencialesFinkok(detalle.ambienteTimbrado), {
    rfcEmisor: detalle.emisorRfc,
    rfcReceptor: detalle.receptorRfc,
    uuid: detalle.folioFiscal,
    // El comprobante de pago siempre declara Total="0" ante el SAT (no factura importes) — mismo criterio que `cancelar-pago.ts`.
    total: facturaDetalle ? facturaDetalle.total ?? "0" : "0",
  });

  if (!("estado" in sat)) {
    return { ok: false, error: sat.mensaje };
  }

  // Sin una respuesta definitiva se conserva lo que ya se sabía: un "plazo
  // vencido" no regresa a "solicitada" por una respuesta vacía del SAT.
  const respuesta = estatusFinal(sat);
  const estatus = respuesta === "solicitada" ? detalle.estatusCancelacion : respuesta;
  const cambio =
    estatus !== detalle.estatusCancelacion &&
    (await resolverCancelacion(idDocumento, detalle.estatusCancelacion, estatus, sat.estatusCancelacion));

  return { ok: true, estatus, cambio };
}

/** Versión para la pantalla: la misma consulta, con un mensaje para el operador. */
export async function verificarEstatusCancelacionUseCase(
  idDocumento: number,
  idCliente: number,
): Promise<CancelarResult> {
  const resultado = await verificarDocumento(idDocumento, idCliente);
  if (!resultado.ok) return resultado;
  return { ok: true, mensaje: MENSAJE_ESTATUS[resultado.estatus] ?? "Estatus actualizado." };
}
