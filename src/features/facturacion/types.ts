/**
 * Factura = `cfdi.factura` + sus `cfdi.concepto`. El emisor siempre es una
 * fila de `corporativo.empresas` con identidad fiscal propia (matriz o
 * sucursal con RFC propio, `@/features/facturacion/repositories/emisor-repository`);
 * el receptor siempre es un `contactos_facturacion` (nunca `empresas`, ver
 * el comentario en `src/lib/db/schema/cfdi.ts` sobre `cveEmpresa`).
 *
 * Comprobantes de Ingreso (incluida la factura global) y de Egreso (notas de
 * crédito). Impuestos por concepto: IVA 16/8/0%, exento o
 * no objeto, y retenciones de IVA e ISR (ver `@/lib/cfdi/impuestos`); sin IEPS
 * ni impuestos locales. Cancelación vive en
 * `use-cases/cancelar-factura.ts` (Fase 2).
 */

import type { ImpuestosConcepto } from "@/lib/cfdi/impuestos";
import type { VentaGlobal } from "@/lib/cfdi/global";
import type { InformacionGlobalCfdi } from "@/lib/cfdi/types";

export type EstadoFactura = "borrador" | "timbrada" | "cancelada";

export type ConceptoInput = ImpuestosConcepto & {
  idServicio: number;
  claveProdServ: string;
  idUnidad: number;
  claveUnidad: string;
  descripcion: string;
  cantidad: number;
  valorUnitario: number;
  /** `NoIdentificacion`: el folio del ticket en una factura global. */
  identificacion?: string | null;
};

export type FacturaListItem = {
  id: number;
  estado: EstadoFactura;
  /**
   * Detalle crudo del trámite de cancelación cuando la factura sigue vigente
   * pero ya se solicitó: `solicitada` (en proceso, pendiente de aceptación),
   * `rechazada` o `plazo_vencido` (el SAT la dejó vigente). `null` si nunca
   * se ha intentado cancelar, o si `estado` ya es `"cancelada"`.
   */
  estatusCancelacion: string | null;
  serie: string | null;
  folio: number | null;
  folioFiscal: string | null;
  emisorNombre: string | null;
  emisorRfc: string | null;
  receptorNombre: string | null;
  receptorRfc: string | null;
  total: string | null;
  fechaTimbrado: string | null;
  /** Factura global al público en general. */
  esGlobal: boolean;
};

/** Fila de Consultas: además del comprobante, lo que falta por cobrar de él. */
export type FacturaConsultaItem = FacturaListItem & {
  /**
   * Lo pendiente de una factura a crédito (PPD) vigente; `saldo: 0` = pagada.
   * `null` si no se le lleva saldo: contado (PUE), borrador, cancelada o con
   * una cancelación por resolver (ver `admiteCobro`).
   */
  cobranza: { saldo: number; idContacto: number } | null;
};

/** Lo que el modal de recordatorio necesita mostrar antes de enviar. */
export type DatosRecordatorio = {
  email: string | null;
  saldo: number | null;
  cuenta: { banco: string; clabe: string } | null;
};

export type FacturaDetalle = FacturaListItem & {
  /** `egreso` = nota de crédito. */
  tipo: "ingreso" | "egreso";
  global: InformacionGlobalCfdi | null;
  idEmpresaEmisora: number;
  idContactoFacturacion: number;
  idUso: number;
  idFormaPago: number;
  idMetodo: number;
  idMoneda: number;
  observacion: string | null;
  /** Régimen fiscal del emisor y del receptor al momento de timbrar (foto, no referencia) — `null` en un borrador aún sin timbrar. */
  idRegimenEmisor: number | null;
  idRegimenReceptor: number | null;
  /** Lugar de expedición (CP del emisor) y CP del receptor, ambos snapshot al timbrar — `null` en un borrador. */
  cpExpedicion: number | null;
  codigoPostalReceptor: number | null;
  conceptos: (ConceptoInput & { importe: number })[];
  /** UUID del CFDI al que este comprobante sustituye (refacturación) o acredita (nota de crédito). */
  cfdiRelacionado: string | null;
  /** `"04"` = sustitución; `"01"` y `"03"` = nota de crédito (ver `RELACIONES_NOTA`). */
  tipoRelacion: string | null;
  /** Ambiente de Finkok con el que se timbró (`null` = borrador aún sin timbrar, o fila histórica sin este dato). */
  ambienteTimbrado: "sandbox" | "produccion" | null;
};

/** Referencia liviana a otra factura del mismo cliente — usada para enlazar original ↔ sustituto en refacturación. */
export type FacturaResumenRelacion = { id: number; folioFiscal: string };

export type CrearBorradorData = {
  idEmpresaEmisora: number;
  idContactoFacturacion: number;
  idUso: number;
  idFormaPago: number;
  idMetodo: number;
  idMoneda: number;
  observacion: string | null;
  conceptos: ConceptoInput[];
  /** Presentes al refacturar (ver `use-cases/refacturar.ts`) y en las notas de crédito. */
  cfdiRelacionado?: string | null;
  tipoRelacion?: string | null;
  /** Presente solo en una factura global. */
  global?: InformacionGlobalCfdi | null;
};

export type FacturaMutationResult = { ok: true; id: number } | { ok: false; error: string };

export type TimbrarResult =
  | { ok: true }
  | { ok: false; error: string; puedeReintentar: boolean };

export type CancelarResult = { ok: true; mensaje: string } | { ok: false; error: string };

/**
 * Notas de crédito (CFDI 4.0 tipo "E"): devuelven o descuentan parte de una
 * factura timbrada. Son otra fila de `cfdi.factura` (`idTipoComprobante = 2`)
 * ligada a la original por su folio fiscal; mientras no se cancelen, reducen el
 * saldo de una factura a crédito.
 */
export const RELACIONES_NOTA = [
  { clave: "01", nombre: "Descuento, bonificación o ajuste" },
  { clave: "03", nombre: "Devolución de mercancía" },
] as const;
export type RelacionNota = (typeof RELACIONES_NOTA)[number]["clave"];

/** Lo que se acredita: un monto con impuestos incluidos, o piezas de los conceptos originales. */
export type ContenidoNota =
  | { modo: "monto"; monto: number; concepto: string }
  /** `indice` = posición del concepto en la factura original. */
  | { modo: "conceptos"; partidas: { indice: number; cantidad: number }[] };

export type DatosNotaCredito = {
  idFactura: number;
  tipoRelacion: RelacionNota;
  idFormaPago: number;
  observacion: string | null;
  contenido: ContenidoNota;
};

/** Una nota de crédito viva (borrador o timbrada) aplicada a una factura. */
export type NotaAplicada = {
  id: number;
  estado: EstadoFactura;
  serie: string | null;
  folio: number | null;
  fechaTimbrado: string | null;
  total: number;
};

export type NotaCreditoListItem = FacturaListItem & {
  facturaOriginal: { id: number; serie: string | null; folio: number | null } | null;
};

/** Datos de una factura global tal como se capturan. */
export type DatosFacturaGlobal = {
  idEmpresaEmisora: number;
  idFormaPago: number;
  observacion: string | null;
  global: InformacionGlobalCfdi;
  incluyeIva: boolean;
  ventas: VentaGlobal[];
};

/**
 * Complementos de pago (CFDI 4.0 tipo "P"): un pago recibido que liquida, total
 * o parcialmente, una o más facturas de ingreso a crédito (método PPD). El
 * comprobante en sí es otra fila de `cfdi.factura` (`idTipoComprobante = 5`,
 * ver `TIPO_COMPROBANTE_PAGO`); `cfdi.pago`/`cfdi.documento_relacionado` (tablas
 * heredadas, sin usar hasta ahora) guardan lo propio del pago.
 */

/** `cfdi.tipo_comprobante` — el complemento de pago es su propio tipo. */
export const TIPO_COMPROBANTE_PAGO = 5;
/** `cfdi.tipo_comprobante` — la nota de crédito es un comprobante de egreso. */
export const TIPO_COMPROBANTE_EGRESO = 2;
/** `cfdi.uso` — CP01 "Pagos", uso de CFDI obligatorio en el receptor de un pago. */
export const CVE_USO_CP01 = 24;
/** `cfdi.metodo_pago` — único método que exige complemento de pago (crédito). */
export const CVE_METODO_PPD = 2;

/**
 * ¿Una factura timbrada con este estatus de cancelación se sigue cobrando? Sí
 * mientras no se haya pedido cancelarla, o si el receptor rechazó la
 * cancelación: ahí el CFDI sigue vigente y el adeudo también. No mientras la
 * solicitud esté en proceso, porque puede acabar cancelada con un pago encima.
 * `plazo_vencido` queda fuera a propósito: ante el SAT, el silencio del
 * receptor suele terminar en cancelación, así que no es un adeudo seguro.
 */
export function admiteCobro(estatusCancelacion: string | null): boolean {
  return estatusCancelacion === null || estatusCancelacion === "rechazada";
}

/**
 * Estatus de una cancelación que el SAT aún no confirma como aceptada ni
 * rechazada: son los que vale la pena volver a consultar. `plazo_vencido`
 * entra porque el SAT puede tardar en pasar de "venció" a "cancelado".
 */
export const ESTATUS_POR_CONFIRMAR = ["solicitada", "plazo_vencido"] as const;

export function cancelacionPorConfirmar(estatusCancelacion: string | null): boolean {
  return (ESTATUS_POR_CONFIRMAR as readonly (string | null)[]).includes(estatusCancelacion);
}

/** Horario de la revisión automática de cancelaciones y resultado de su última corrida. */
export type ProgramacionCancelaciones = {
  activo: boolean;
  /** `HH:MM`, hora del centro de México. */
  hora: string;
  /** 0 = domingo … 6 = sábado. */
  dias: number[];
  ultima: { fecha: string; revisadas: number; actualizadas: number; errores: number } | null;
};

/** Una solicitud de cancelación, en espera o ya resuelta, para el tablero. */
export type SolicitudCancelacion = {
  id: number;
  tipo: "factura" | "nota" | "pago";
  serie: string | null;
  folio: number | null;
  folioFiscal: string | null;
  receptorNombre: string | null;
  /** `null` en complementos de pago, que ante el SAT no llevan importe. */
  total: number | null;
  estatus: string;
  detalleSat: string | null;
  /** Hora local del acuse, `AAAA-MM-DDTHH:mm:ss…`, tal como lo entrega el PAC. */
  solicitadaEl: string | null;
  /** Instante ISO en que Nuvio supo la respuesta; `null` si sigue en espera. */
  resueltaEl: string | null;
};

/** Una factura de ingreso PPD con saldo pendiente, candidata a recibir un pago. */
export type FacturaPorPagar = {
  id: number;
  serie: string | null;
  folio: number | null;
  folioFiscal: string;
  emisorNombre: string | null;
  idEmpresaEmisora: number;
  receptorNombre: string | null;
  receptorRfc: string | null;
  idContactoFacturacion: number;
  fechaTimbrado: string | null;
  /** Total del CFDI de ingreso: con IVA y ya sin lo retenido. */
  total: number;
  /** Suma de lo ya pagado por complementos previos (borrador o timbrados) vivos. */
  pagado: number;
  /** Suma de las notas de crédito vivas (borrador o timbradas). */
  acreditado: number;
  /** `total - pagado - acreditado`, nunca negativo. */
  saldo: number;
  /** Parcialidad que le tocaría al próximo pago. */
  siguienteParcialidad: number;
};

/** Datos del pago recibido, capturados por el operador. */
export type DatosPago = {
  idFormaPago: number;
  /** `AAAA-MM-DD`; la hora se fija a mediodía local. */
  fechaPago: string;
  numeroOperacion: string;
  cuentaOrdenante: string | null;
  cuentaBeneficiario: string | null;
};

/** Una factura de ingreso que este pago liquida (total o parcialmente). */
export type DocumentoAPagar = {
  idFactura: number;
  /** Lo que se abona a ESTA factura con este pago. */
  importePagado: number;
};

export type CrearBorradorPagoResult = { ok: true; id: number } | { ok: false; error: string };

export type PagoListItem = {
  id: number;
  estado: EstadoFactura;
  estatusCancelacion: string | null;
  serie: string | null;
  folio: number | null;
  folioFiscal: string | null;
  emisorNombre: string | null;
  emisorRfc: string | null;
  receptorNombre: string | null;
  receptorRfc: string | null;
  fechaPago: string | null;
  monto: string | null;
  documentos: number;
  fechaTimbrado: string | null;
};

export type PagoDocumentoDetalle = {
  folioFiscal: string | null;
  serieFolio: string;
  parcialidad: string | null;
  impSaldoAnt: number;
  impPagado: number;
  impSaldoInsoluto: number;
};

/** Un pago (ya timbrado) aplicado a una factura de ingreso — para mostrar su historial en el detalle de la factura. */
export type PagoAplicado = {
  idPago: number;
  folioFiscal: string | null;
  fechaPago: string | null;
  impPagado: number;
};

export type PagoDetalle = PagoListItem & {
  idEmpresaEmisora: number;
  idContactoFacturacion: number;
  idFormaPago: number | null;
  numeroOperacion: string | null;
  documentosDetalle: PagoDocumentoDetalle[];
  /** Ambiente de Finkok con el que se timbró (`null` = borrador aún sin timbrar, o fila histórica sin este dato). */
  ambienteTimbrado: "sandbox" | "produccion" | null;
};
