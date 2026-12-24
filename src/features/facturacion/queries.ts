import {
  getCuentasPorCobrarPorAntiguedad,
  getFacturadoPorDia,
  getResumenFacturacion,
  getTopClientes,
  type AntiguedadBucket,
  type ClienteTop,
  type FacturadoDia,
  type ResumenFacturacion,
} from "./repositories/dashboard-repository";
import { getProgramacion, listSolicitudesCancelacion } from "./repositories/cancelaciones-repository";
import { listEmisores } from "./repositories/emisor-repository";
import {
  findFacturaPorFolioFiscal,
  findSustitutoTimbrado,
  getFacturaDetalle,
  listFacturas,
  listFacturasTimbradasEnRango,
} from "./repositories/facturas-repository";
import { listNotasCredito, listNotasDeFactura } from "./repositories/notas-credito-repository";
import {
  getPagoDetalle,
  getSaldoPendiente,
  listFacturasPorPagar,
  listPagos,
  listSaldosPpd,
  listPagosDeFactura,
  listPagosTimbradosEnRango,
} from "./repositories/pagos-repository";
import type { EmisorListItem } from "./repositories/emisor-repository";
import { TIPO_COMPROBANTE_EGRESO } from "./types";
import type {
  FacturaConsultaItem,
  FacturaDetalle,
  FacturaListItem,
  FacturaPorPagar,
  FacturaResumenRelacion,
  NotaAplicada,
  NotaCreditoListItem,
  PagoAplicado,
  PagoDetalle,
  PagoListItem,
  ProgramacionCancelaciones,
  SolicitudCancelacion,
} from "./types";

export function getFacturasList(idCliente: number): Promise<FacturaListItem[]> {
  return listFacturas(idCliente);
}

/** Facturas con su saldo por cobrar, para Consultas. */
export async function getFacturasConsulta(idCliente: number): Promise<FacturaConsultaItem[]> {
  const [facturas, saldos] = await Promise.all([listFacturas(idCliente), listSaldosPpd(idCliente)]);
  const porId = new Map(saldos.map((s) => [s.id, { saldo: s.saldo, idContacto: s.idContactoFacturacion }]));
  return facturas.map((f) => ({ ...f, cobranza: porId.get(f.id) ?? null }));
}

export function getFacturaById(id: number, idCliente: number): Promise<FacturaDetalle | null> {
  return getFacturaDetalle(id, idCliente);
}

export function getEmisoresList(idCliente: number): Promise<EmisorListItem[]> {
  return listEmisores(idCliente);
}

export function getPagosList(idCliente: number): Promise<PagoListItem[]> {
  return listPagos(idCliente);
}

export function getPagoById(id: number, idCliente: number): Promise<PagoDetalle | null> {
  return getPagoDetalle(id, idCliente);
}

export function getFacturasPorPagar(idCliente: number, idContactoFacturacion?: number): Promise<FacturaPorPagar[]> {
  return listFacturasPorPagar(idCliente, idContactoFacturacion);
}

export function getSaldoPendienteFactura(idFactura: number, idCliente: number): Promise<number | null> {
  return getSaldoPendiente(idFactura, idCliente);
}

export function getPagosDeFactura(idFactura: number, idCliente: number): Promise<PagoAplicado[]> {
  return listPagosDeFactura(idFactura, idCliente);
}

export function getNotasCreditoList(idCliente: number): Promise<NotaCreditoListItem[]> {
  return listNotasCredito(idCliente);
}

export function getNotasDeFactura(folioFiscal: string, idCliente: number): Promise<NotaAplicada[]> {
  return listNotasDeFactura(folioFiscal, idCliente);
}

/** La factura a la que este CFDI sustituye o acredita (por su folio fiscal), si aplica. */
export function getFacturaOriginal(folioFiscal: string, idCliente: number): Promise<FacturaResumenRelacion | null> {
  return findFacturaPorFolioFiscal(folioFiscal, idCliente);
}

/** El sustituto YA TIMBRADO de esta factura, si ya se refacturó y timbró. */
export function getSustitutoTimbrado(folioFiscal: string, idCliente: number): Promise<FacturaResumenRelacion | null> {
  return findSustitutoTimbrado(folioFiscal, idCliente);
}

// ---- Dashboard ----

export function getResumenDashboard(idCliente: number): Promise<ResumenFacturacion> {
  return getResumenFacturacion(idCliente);
}

export function getFacturadoDiario(idCliente: number, dias?: number): Promise<FacturadoDia[]> {
  return getFacturadoPorDia(idCliente, dias);
}

export function getClientesTop(idCliente: number, limite?: number, dias?: number): Promise<ClienteTop[]> {
  return getTopClientes(idCliente, limite, dias);
}

export function getCuentasPorCobrar(idCliente: number): Promise<{ buckets: AntiguedadBucket[]; total: number }> {
  return getCuentasPorCobrarPorAntiguedad(idCliente);
}

// ---- Cancelaciones ----

export function getSolicitudesCancelacion(idCliente: number): Promise<SolicitudCancelacion[]> {
  return listSolicitudesCancelacion(idCliente);
}

export function getProgramacionCancelaciones(idCliente: number): Promise<ProgramacionCancelaciones> {
  return getProgramacion(idCliente);
}

// ---- Paquete contable ----

export function getFacturasTimbradasEnRango(
  idCliente: number,
  desde: string,
  hasta: string,
  idEmpresaEmisora?: number,
): Promise<{ id: number; folioFiscal: string | null }[]> {
  return listFacturasTimbradasEnRango(idCliente, desde, hasta, idEmpresaEmisora);
}

export function getNotasTimbradasEnRango(
  idCliente: number,
  desde: string,
  hasta: string,
  idEmpresaEmisora?: number,
): Promise<{ id: number; folioFiscal: string | null }[]> {
  return listFacturasTimbradasEnRango(idCliente, desde, hasta, idEmpresaEmisora, TIPO_COMPROBANTE_EGRESO);
}

export function getPagosTimbradosEnRango(
  idCliente: number,
  desde: string,
  hasta: string,
  idEmpresaEmisora?: number,
): Promise<{ id: number; folioFiscal: string | null }[]> {
  return listPagosTimbradosEnRango(idCliente, desde, hasta, idEmpresaEmisora);
}
