/**
 * Armado del XML de un CFDI 4.0 tipo "P" (Pago) con el complemento Pagos 2.0.
 *
 * Función pura, como `xml.ts`: recibe el pago ya traducido y devuelve texto. Un
 * comprobante de pago NO factura nada —SubTotal y Total van en 0 y la Moneda es
 * "XXX"—: su información viva está en el nodo `pago20:Pagos`, que relaciona los
 * CFDI de ingreso pagados (`DoctoRelacionado`) y registra el pago recibido.
 *
 * Portado de `facturacion-facil` (motor CFDI ya probado contra el SAT vía
 * Finkok), ver [[nuvio-facturacion-modulo]].
 */

import { attrs, esc, numero, SELLO_VACIO } from "./xml";
import { FACTOR_EXENTO, IMPUESTO_ISR, IMPUESTO_IVA, type EmisorCfdi, type ReceptorCfdi, type RetencionCfdi, type TrasladoCfdi } from "./types";

/** Los importes en MXN llevan 2 decimales; la tasa, 6. */
const DEC_MXN = 2;
const DEC_TASA = 6;

/** Valores fijos del comprobante de pago (Anexo 20). */
const VERSION_CFDI_XML = "4.0";
const VERSION_PAGOS = "2.0";
const MONEDA_COMPROBANTE = "XXX";
const TIPO_COMPROBANTE_P = "P";
const EXPORTACION_NO_APLICA = "01";
/** Concepto único obligatorio de un CFDI de pago. */
const CLAVE_PROD_SERV_PAGO = "84111506";
const CLAVE_UNIDAD_PAGO = "ACT";
const DESCRIPCION_PAGO = "Pago";
/** ObjetoImp del concepto de pago: 01 = no objeto de impuesto. */
const OBJETO_IMP_CONCEPTO = "01";
/** ObjetoImpDR: 02 = el documento pagado causa impuestos (también a tasa 0 o exento); 01 = no es objeto. */
const OBJETO_IMP_DR_SI = "02";
const OBJETO_IMP_DR_NO = "01";
/** Cuando la moneda del documento coincide con la del pago, la equivalencia es 1. */
const EQUIVALENCIA_DR = "1";

const XMLNS_CFDI = "http://www.sat.gob.mx/cfd/4";
const XMLNS_PAGO20 = "http://www.sat.gob.mx/Pagos20";
const XMLNS_XSI = "http://www.w3.org/2001/XMLSchema-instance";
const SCHEMA_LOCATION =
  "http://www.sat.gob.mx/cfd/4 http://www.sat.gob.mx/sitio_internet/cfd/4/cfdv40.xsd " +
  "http://www.sat.gob.mx/Pagos20 http://www.sat.gob.mx/sitio_internet/cfd/Pagos/Pagos20.xsd";

/** Un CFDI de ingreso que este pago liquida, ya traducido a lo que el XML pide. */
export interface DoctoRelacionadoXml {
  /** UUID del CFDI de ingreso relacionado. */
  idDocumento: string;
  serie: string | null;
  folio: string | null;
  numParcialidad: number;
  impSaldoAnt: number;
  impPagado: number;
  impSaldoInsoluto: number;
  /** Impuestos que corresponden a este abono, uno por impuesto, factor y tasa, ya al centavo. */
  traslados: TrasladoCfdi[];
  retenciones: RetencionCfdi[];
}

/** Un pago recibido con los documentos que liquida. */
export interface PagoXml {
  serie: string;
  folio: string;
  /** `AAAA-MM-DDTHH:MM:SS` del comprobante (momento del sellado). */
  fecha: string;
  lugarExpedicion: string;
  emisor: EmisorCfdi;
  receptor: ReceptorCfdi;
  /** `AAAA-MM-DDTHH:MM:SS` del pago (lo capturó el operador). */
  fechaPago: string;
  /** Forma de pago del SAT (01, 03…). */
  formaDePagoP: string;
  monedaP: string;
  monto: number;
  numOperacion: string | null;
  documentos: DoctoRelacionadoXml[];
}

/** Suma redondeada al centavo de una lista de importes. */
function suma(valores: number[]): number {
  return Number(valores.reduce((a, b) => a + b, 0).toFixed(DEC_MXN));
}

/** Un traslado, con el sufijo de su nivel: `DR` (documento) o `P` (resumen del pago). */
function xmlTraslado(sufijo: "DR" | "P", t: TrasladoCfdi): string {
  return `<pago20:Traslado${sufijo} ${attrs([
    [`Base${sufijo}`, numero(t.base, DEC_MXN)],
    [`Impuesto${sufijo}`, t.impuesto],
    [`TipoFactor${sufijo}`, t.tipoFactor],
    [`TasaOCuota${sufijo}`, t.tasaOCuota === null ? null : numero(t.tasaOCuota, DEC_TASA)],
    [`Importe${sufijo}`, t.importe === null ? null : numero(t.importe, DEC_MXN)],
  ])}/>`;
}

function xmlRetencionDr(r: RetencionCfdi): string {
  return `<pago20:RetencionDR ${attrs([
    ["BaseDR", numero(r.base, DEC_MXN)],
    ["ImpuestoDR", r.impuesto],
    ["TipoFactorDR", r.tipoFactor],
    ["TasaOCuotaDR", numero(r.tasaOCuota, DEC_TASA)],
    ["ImporteDR", numero(r.importe, DEC_MXN)],
  ])}/>`;
}

/** Nodo de impuestos de un nivel: retenciones y luego traslados, omitiendo lo que no haya. */
function xmlImpuestos(sufijo: "DR" | "P", retenciones: string[], traslados: string[]): string {
  if (retenciones.length === 0 && traslados.length === 0) return "";
  const grupo = (nombre: string, nodos: string[]) =>
    nodos.length > 0 ? `<pago20:${nombre}${sufijo}>${nodos.join("")}</pago20:${nombre}${sufijo}>` : "";
  return `<pago20:Impuestos${sufijo}>${grupo("Retenciones", retenciones)}${grupo("Traslados", traslados)}</pago20:Impuestos${sufijo}>`;
}

/** Los impuestos de todos los documentos del pago, sumados desde lo declarado en cada uno. */
function resumenPago(docs: DoctoRelacionadoXml[]) {
  const grupos = new Map<string, TrasladoCfdi[]>();
  for (const t of docs.flatMap((d) => d.traslados)) {
    const clave = `${t.impuesto}|${t.tipoFactor}|${t.tasaOCuota}`;
    grupos.set(clave, [...(grupos.get(clave) ?? []), t]);
  }
  const traslados: TrasladoCfdi[] = [...grupos.values()].map((g) => ({
    ...g[0],
    base: suma(g.map((t) => t.base)),
    importe: g[0].importe === null ? null : suma(g.map((t) => t.importe ?? 0)),
  }));
  const retenciones = [IMPUESTO_ISR, IMPUESTO_IVA].flatMap((impuesto) => {
    const propias = docs.flatMap((d) => d.retenciones).filter((r) => r.impuesto === impuesto);
    return propias.length > 0 ? [{ impuesto, importe: suma(propias.map((r) => r.importe)) }] : [];
  });
  return { traslados, retenciones };
}

function xmlDoctoRelacionado(d: DoctoRelacionadoXml): string {
  const impuestos = xmlImpuestos(
    "DR",
    d.retenciones.map(xmlRetencionDr),
    d.traslados.map((t) => xmlTraslado("DR", t)),
  );
  const cabecera = attrs([
    ["IdDocumento", d.idDocumento],
    ["Serie", d.serie],
    ["Folio", d.folio],
    ["MonedaDR", "MXN"],
    ["EquivalenciaDR", EQUIVALENCIA_DR],
    ["NumParcialidad", String(d.numParcialidad)],
    ["ImpSaldoAnt", numero(d.impSaldoAnt, DEC_MXN)],
    ["ImpPagado", numero(d.impPagado, DEC_MXN)],
    ["ImpSaldoInsoluto", numero(d.impSaldoInsoluto, DEC_MXN)],
    ["ObjetoImpDR", impuestos ? OBJETO_IMP_DR_SI : OBJETO_IMP_DR_NO],
  ]);
  return impuestos
    ? `<pago20:DoctoRelacionado ${cabecera}>${impuestos}</pago20:DoctoRelacionado>`
    : `<pago20:DoctoRelacionado ${cabecera}/>`;
}

/** El complemento `pago20:Pagos` completo: Totales + un Pago con sus documentos. */
function xmlPagos(c: PagoXml): string {
  const { traslados, retenciones } = resumenPago(c.documentos);
  const retenido = (impuesto: string) => {
    const r = retenciones.find((x) => x.impuesto === impuesto);
    return r ? numero(r.importe, DEC_MXN) : null;
  };
  /** Base e importe de un IVA a cierta tasa; ausentes si ningún documento lo lleva. */
  const iva = (tasa: number) => {
    const t = traslados.find((x) => x.tasaOCuota === tasa);
    return { base: t ? numero(t.base, DEC_MXN) : null, importe: t ? numero(t.importe ?? 0, DEC_MXN) : null };
  };
  const exento = traslados.find((t) => t.tipoFactor === FACTOR_EXENTO);

  const totales = attrs([
    ["TotalRetencionesIVA", retenido(IMPUESTO_IVA)],
    ["TotalRetencionesISR", retenido(IMPUESTO_ISR)],
    ["TotalTrasladosBaseIVA16", iva(0.16).base],
    ["TotalTrasladosImpuestoIVA16", iva(0.16).importe],
    ["TotalTrasladosBaseIVA8", iva(0.08).base],
    ["TotalTrasladosImpuestoIVA8", iva(0.08).importe],
    ["TotalTrasladosBaseIVA0", iva(0).base],
    ["TotalTrasladosImpuestoIVA0", iva(0).importe],
    ["TotalTrasladosBaseIVAExento", exento ? numero(exento.base, DEC_MXN) : null],
    ["MontoTotalPagos", numero(c.monto, DEC_MXN)],
  ]);

  const pago = attrs([
    ["FechaPago", c.fechaPago],
    ["FormaDePagoP", c.formaDePagoP],
    ["MonedaP", c.monedaP],
    // El SAT exige TipoCambioP="1" cuando MonedaP es MXN (y el tipo de cambio real
    // si fuera otra moneda; aquí solo operamos en MXN). Sin esto el PAC rechaza:
    // "El campo TipoCambioP debe contener el valor '1'".
    ["TipoCambioP", c.monedaP === "MXN" ? "1" : null],
    ["Monto", numero(c.monto, DEC_MXN)],
    ["NumOperacion", c.numOperacion],
  ]);

  return (
    `<pago20:Pagos Version="${VERSION_PAGOS}">` +
    `<pago20:Totales ${totales}/>` +
    `<pago20:Pago ${pago}>` +
    c.documentos.map(xmlDoctoRelacionado).join("") +
    xmlImpuestos(
      "P",
      retenciones.map(
        (r) => `<pago20:RetencionP ${attrs([["ImpuestoP", r.impuesto], ["ImporteP", numero(r.importe, DEC_MXN)]])}/>`,
      ),
      traslados.map((t) => xmlTraslado("P", t)),
    ) +
    `</pago20:Pago>` +
    `</pago20:Pagos>`
  );
}

/**
 * Arma el XML del comprobante de pago con el atributo `Sello` vacío. La cadena
 * original se calcula sobre este XML (incluyendo `pago20:Pagos`, que SÍ se firma)
 * y el sello se inserta después con `conSello` de `xml.ts`.
 */
export function construirXmlPago(c: PagoXml, noCertificado: string, certificadoBase64: string): string {
  const comprobante = attrs([
    ["Version", VERSION_CFDI_XML],
    ["Serie", c.serie],
    ["Folio", c.folio],
    ["Fecha", c.fecha],
    ["NoCertificado", noCertificado],
    ["Certificado", certificadoBase64],
    ["SubTotal", "0"],
    ["Moneda", MONEDA_COMPROBANTE],
    ["Total", "0"],
    ["TipoDeComprobante", TIPO_COMPROBANTE_P],
    ["Exportacion", EXPORTACION_NO_APLICA],
    ["LugarExpedicion", c.lugarExpedicion],
  ]);

  const emisor = `<cfdi:Emisor ${attrs([
    ["Rfc", c.emisor.rfc],
    ["Nombre", c.emisor.nombre],
    ["RegimenFiscal", c.emisor.regimenFiscal],
  ])}/>`;

  const receptor = `<cfdi:Receptor ${attrs([
    ["Rfc", c.receptor.rfc],
    ["Nombre", c.receptor.nombre],
    ["DomicilioFiscalReceptor", c.receptor.domicilioFiscalReceptor],
    ["RegimenFiscalReceptor", c.receptor.regimenFiscalReceptor],
    ["UsoCFDI", c.receptor.usoCfdi],
  ])}/>`;

  // El concepto único de un pago: clave 84111506, cantidad 1, importe 0.
  const conceptos =
    `<cfdi:Conceptos><cfdi:Concepto ${attrs([
      ["ClaveProdServ", CLAVE_PROD_SERV_PAGO],
      ["Cantidad", "1"],
      ["ClaveUnidad", CLAVE_UNIDAD_PAGO],
      ["Descripcion", DESCRIPCION_PAGO],
      ["ValorUnitario", "0"],
      ["Importe", "0"],
      ["ObjetoImp", OBJETO_IMP_CONCEPTO],
    ])}/></cfdi:Conceptos>`;

  return (
    `<?xml version="1.0" encoding="UTF-8"?>` +
    `<cfdi:Comprobante xmlns:cfdi="${XMLNS_CFDI}" xmlns:pago20="${XMLNS_PAGO20}" ` +
    `xmlns:xsi="${XMLNS_XSI}" xsi:schemaLocation="${esc(SCHEMA_LOCATION)}" ${comprobante}${SELLO_VACIO}>` +
    emisor +
    receptor +
    conceptos +
    `<cfdi:Complemento>${xmlPagos(c)}</cfdi:Complemento>` +
    `</cfdi:Comprobante>`
  );
}
