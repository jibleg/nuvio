import { and, desc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { concepto, conceptoImpuestos, contactosFacturacion, empresas, factura, servicio, unidad } from "@/lib/db/schema";
import { ahoraCfdi } from "@/lib/cfdi/fecha";
import { impuestosCfdi, tratamientoDeTasa, type ImpuestosConcepto } from "@/lib/cfdi/impuestos";
import { FACTOR_EXENTO, IMPUESTO_ISR, IMPUESTO_IVA } from "@/lib/cfdi/types";
import type {
  ConceptoInput,
  CrearBorradorData,
  EstadoFactura,
  FacturaDetalle,
  FacturaListItem,
  FacturaResumenRelacion,
} from "../types";
import { TIPO_COMPROBANTE_EGRESO } from "../types";

/** `db` o la transacción en curso. */
export type Ejecutor = Pick<typeof db, "select" | "insert" | "update" | "delete">;

/** `cfdi.tipo_comprobante` — comprobante de Ingreso. Compartido con `pagos-repository` (tipo Pago = 5, ver `TIPO_COMPROBANTE_PAGO` en `../types`). */
export const TIPO_COMPROBANTE_INGRESO = 1;
/** `cfdi.impuesto` por clave SAT. */
const CVE_IMPUESTO: Record<string, number> = { [IMPUESTO_ISR]: 1, [IMPUESTO_IVA]: 2 };
/** `cfdi.factor`: el catálogo legado guarda otros nombres que el SAT, por eso se traduce por clave. */
const CVE_FACTOR_TASA = 1;
const CVE_FACTOR_EXENTO = 3;
/** `concepto_impuestos.tipo_impuesto`. */
const TIPO_TRASLADO = 0;
const TIPO_RETENCION = 1;

/** Compartido con `pagos-repository`: mismo criterio (tipoFactura + estatusCancelacion) para cualquier fila de `cfdi.factura`, sea Ingreso o Pago. */
export function toEstado(tipoFactura: number | null, estatusCancelacion: string | null): EstadoFactura {
  if (estatusCancelacion === "cancelada") return "cancelada";
  return tipoFactura === 1 ? "timbrada" : "borrador";
}

/**
 * `factura.ambiente_timbrado` guarda "PROD"/"TEST" (ver `marcarTimbrada`); un
 * borrador aún sin timbrar, o una fila histórica de antes de este campo, la
 * trae en NULL. Compartido con `pagos-repository`.
 */
export function toAmbiente(ambienteTimbrado: string | null): "sandbox" | "produccion" | null {
  if (ambienteTimbrado === "PROD") return "produccion";
  if (ambienteTimbrado === "TEST") return "sandbox";
  return null;
}

const listSelect = {
  id: factura.id,
  tipoFactura: factura.tipoFactura,
  estatusCancelacion: factura.estatusCancelacion,
  serie: factura.serie,
  folio: factura.folio,
  folioFiscal: factura.folioFiscal,
  fechaTimbrado: factura.fechaTimbrado,
  importe: factura.importe,
  emisorNombreCol: factura.emisorNombre,
  emisorRfcCol: factura.emisorRfc,
  nombreCol: factura.nombre,
  rfcCol: factura.rfc,
  idEmpresaEmisora: factura.idEmpresaEmisora,
  idContactoFacturacion: factura.idContactoFacturacion,
  cfdiRelacionado: factura.cfdiRelacionado,
  globalPeriodicidad: factura.globalPeriodicidad,
};

/**
 * Total de un borrador calculado de sus conceptos vivos: `factura.importe` solo
 * se escribe al timbrar. Redondea por grupo de impuesto, igual que
 * `totalesFactura`, para que la lista no difiera un centavo de lo timbrado.
 */
const totalBorradorSql = sql<string | null>`(
  select round(sum(c.importe_concepto), 2) + coalesce((
    select sum(g.importe) from (
      select round(sum(ci.importe_impuesto), 2) * case when ci.tipo_impuesto = 1 then -1 else 1 end as importe
      from cfdi.concepto_impuestos ci
      join cfdi.concepto c2 on c2.cve_concepto = ci.cve_concepto
      where c2.cve_factura = ${factura.id} and c2.activo = 1 and ci.activo = 1
      group by ci.tipo_impuesto, ci.cve_impuesto,
        case when ci.tipo_impuesto = 1 then null else ci.tasa_cuota_impuesto end
    ) g
  ), 0)
  from cfdi.concepto c
  where c.cve_factura = ${factura.id} and c.activo = 1
)`;

/** Facturas de ingreso (incluidas las globales) de un cliente. */
export function listFacturas(idCliente: number): Promise<FacturaListItem[]> {
  return listComprobantes(idCliente, TIPO_COMPROBANTE_INGRESO);
}

/**
 * Comprobantes de un tipo — filtra por `cve_cliente` de la empresa EMISORA
 * (`factura` no tiene columna de tenant propia). Ingresos, egresos y pagos son
 * filas de esta misma tabla y cada uno tiene su listado: no deben mezclarse.
 */
export async function listComprobantes(
  idCliente: number,
  idTipoComprobante: number,
): Promise<(FacturaListItem & { cfdiRelacionado: string | null })[]> {
  const rows = await db
    .select({
      ...listSelect,
      emisorRazonSocial: empresas.razonSocial,
      emisorNombreComercial: empresas.nombreComercial,
      emisorRfcVivo: empresas.rfc,
      receptorRazonSocial: contactosFacturacion.razonSocial,
      receptorRfcVivo: contactosFacturacion.rfc,
      totalBorrador: sql<string | null>`case when ${factura.importe} is null then ${totalBorradorSql} end`,
    })
    .from(factura)
    .innerJoin(empresas, eq(empresas.id, factura.idEmpresaEmisora))
    .leftJoin(contactosFacturacion, eq(contactosFacturacion.id, factura.idContactoFacturacion))
    .where(and(eq(empresas.idCliente, idCliente), eq(factura.idTipoComprobante, idTipoComprobante)))
    .orderBy(desc(factura.id));

  // Emisor, receptor y total son snapshots que se escriben al timbrar; un
  // borrador aún no los tiene, así que se muestran sus datos vivos.
  return rows.map((r) => ({
    id: r.id,
    estado: toEstado(r.tipoFactura, r.estatusCancelacion),
    estatusCancelacion: r.estatusCancelacion,
    serie: r.serie,
    folio: r.folio,
    folioFiscal: r.folioFiscal,
    emisorNombre: r.emisorNombreCol ?? r.emisorRazonSocial ?? r.emisorNombreComercial,
    emisorRfc: r.emisorRfcCol ?? r.emisorRfcVivo,
    receptorNombre: r.nombreCol ?? r.receptorRazonSocial,
    receptorRfc: r.rfcCol ?? r.receptorRfcVivo,
    total: r.importe ?? r.totalBorrador,
    fechaTimbrado: r.fechaTimbrado,
    esGlobal: r.globalPeriodicidad !== null,
    cfdiRelacionado: r.cfdiRelacionado,
  }));
}

/** Detalle de una factura o de una nota de crédito (se distinguen por `tipo`). */
export async function getFacturaDetalle(id: number, idCliente: number): Promise<FacturaDetalle | null> {
  const [row] = await db
    .select({
      ...listSelect,
      idUso: factura.idUso,
      idFormaPago: factura.idFormaPago,
      idMetodo: factura.idMetodo,
      idMoneda: factura.idMoneda,
      observacion: factura.observacion,
      tipoRelacion: factura.tipoRelacion,
      idTipoComprobante: factura.idTipoComprobante,
      globalMeses: factura.globalMeses,
      globalAnio: factura.globalAnio,
      ambienteTimbrado: factura.ambienteTimbrado,
      idRegimenEmisor: factura.idRegimenEmisor,
      idRegimenReceptor: factura.idRegimen,
      cpExpedicion: factura.cpExpedicion,
      codigoPostalReceptor: factura.codigoPostal,
      // En un borrador el receptor aún no se congela: se muestra el cliente ligado.
      receptorRazonSocial: contactosFacturacion.razonSocial,
      receptorRfcVivo: contactosFacturacion.rfc,
    })
    .from(factura)
    .innerJoin(empresas, eq(empresas.id, factura.idEmpresaEmisora))
    .leftJoin(contactosFacturacion, eq(contactosFacturacion.id, factura.idContactoFacturacion))
    .where(
      and(
        eq(factura.id, id),
        eq(empresas.idCliente, idCliente),
        inArray(factura.idTipoComprobante, [TIPO_COMPROBANTE_INGRESO, TIPO_COMPROBANTE_EGRESO]),
      ),
    )
    .limit(1);
  if (!row || !row.idEmpresaEmisora || !row.idContactoFacturacion) return null;

  const conceptoRows = await db
    .select({
      id: concepto.id,
      idServicio: concepto.idServicio,
      claveProdServ: servicio.clave,
      idUnidad: concepto.idUnidad,
      claveUnidad: unidad.clave,
      identificacion: concepto.identificacion,
      cantidad: concepto.cantidad,
      descripcion: concepto.descripcion,
      precio: concepto.precio,
      importe: concepto.importe,
    })
    .from(concepto)
    .leftJoin(servicio, eq(servicio.id, concepto.idServicio))
    .leftJoin(unidad, eq(unidad.id, concepto.idUnidad))
    .where(and(eq(concepto.idFactura, id), eq(concepto.activo, 1)))
    .orderBy(concepto.orden);
  const impuestos = await impuestosPorConcepto(conceptoRows.map((c) => c.id));

  return {
    id: row.id,
    tipo: row.idTipoComprobante === TIPO_COMPROBANTE_EGRESO ? "egreso" : "ingreso",
    esGlobal: row.globalPeriodicidad !== null,
    global: row.globalPeriodicidad
      ? { periodicidad: row.globalPeriodicidad, meses: row.globalMeses ?? "", anio: row.globalAnio ?? 0 }
      : null,
    estado: toEstado(row.tipoFactura, row.estatusCancelacion),
    estatusCancelacion: row.estatusCancelacion,
    serie: row.serie,
    folio: row.folio,
    folioFiscal: row.folioFiscal,
    emisorNombre: row.emisorNombreCol,
    emisorRfc: row.emisorRfcCol,
    receptorNombre: row.nombreCol ?? row.receptorRazonSocial,
    receptorRfc: row.rfcCol ?? row.receptorRfcVivo,
    total: row.importe,
    fechaTimbrado: row.fechaTimbrado,
    idEmpresaEmisora: row.idEmpresaEmisora,
    idContactoFacturacion: row.idContactoFacturacion,
    idUso: row.idUso,
    idFormaPago: row.idFormaPago,
    idMetodo: row.idMetodo,
    idMoneda: row.idMoneda,
    observacion: row.observacion,
    idRegimenEmisor: row.idRegimenEmisor,
    idRegimenReceptor: row.idRegimenReceptor,
    cpExpedicion: row.cpExpedicion,
    codigoPostalReceptor: row.codigoPostalReceptor,
    cfdiRelacionado: row.cfdiRelacionado,
    tipoRelacion: row.tipoRelacion,
    ambienteTimbrado: toAmbiente(row.ambienteTimbrado),
    conceptos: conceptoRows.map((c) => ({
      idServicio: c.idServicio,
      claveProdServ: c.claveProdServ ?? "",
      idUnidad: c.idUnidad,
      claveUnidad: c.claveUnidad ?? "",
      descripcion: c.descripcion ?? "",
      identificacion: c.identificacion,
      cantidad: c.cantidad,
      valorUnitario: Number(c.precio),
      ...(impuestos.get(c.id) ?? SIN_IMPUESTOS),
      importe: Number(c.importe),
    })),
  };
}

/** Un concepto sin filas en `concepto_impuestos` no es objeto de impuesto. */
const SIN_IMPUESTOS: ImpuestosConcepto = { iva: "no_objeto", retencionIva: null, retencionIsr: null };

async function impuestosPorConcepto(idsConceptos: number[]): Promise<Map<number, ImpuestosConcepto>> {
  const porConcepto = new Map<number, ImpuestosConcepto>();
  if (idsConceptos.length === 0) return porConcepto;
  const filas = await db
    .select({
      idConcepto: conceptoImpuestos.idConcepto,
      idFactor: conceptoImpuestos.idFactor,
      idImpuesto: conceptoImpuestos.idImpuesto,
      tipo: conceptoImpuestos.tipoImpuesto,
      tasa: conceptoImpuestos.tasaCuota,
    })
    .from(conceptoImpuestos)
    .where(and(inArray(conceptoImpuestos.idConcepto, idsConceptos), eq(conceptoImpuestos.activo, 1)));

  for (const f of filas) {
    const actual = porConcepto.get(f.idConcepto) ?? { ...SIN_IMPUESTOS };
    if (f.tipo === TIPO_RETENCION) {
      if (f.idImpuesto === CVE_IMPUESTO[IMPUESTO_ISR]) actual.retencionIsr = Number(f.tasa);
      else actual.retencionIva = Number(f.tasa);
    } else {
      actual.iva = tratamientoDeTasa(f.idFactor === CVE_FACTOR_EXENTO ? null : Number(f.tasa));
    }
    porConcepto.set(f.idConcepto, actual);
  }
  return porConcepto;
}

async function insertarConceptos(idFactura: number, conceptos: ConceptoInput[], tx: Ejecutor = db): Promise<void> {
  for (const [i, c] of conceptos.entries()) {
    const importe = c.cantidad * c.valorUnitario;
    const [{ id: idConcepto }] = await tx
      .insert(concepto)
      .values({
        idFactura,
        idServicio: c.idServicio,
        idUnidad: c.idUnidad,
        descripcion: c.descripcion,
        identificacion: c.identificacion || null,
        cantidad: c.cantidad,
        precio: String(c.valorUnitario),
        importe: String(importe),
        orden: i + 1,
        activo: 1,
      })
      .returning({ id: concepto.id });

    const { traslado, retenciones } = impuestosCfdi(importe, c);
    const filas = [
      ...(traslado ? [{ ...traslado, tipo: TIPO_TRASLADO }] : []),
      ...retenciones.map((r) => ({ ...r, tipo: TIPO_RETENCION })),
    ];
    if (filas.length > 0) {
      await tx.insert(conceptoImpuestos).values(
        filas.map((f) => ({
          idConcepto,
          idFactor: f.tipoFactor === FACTOR_EXENTO ? CVE_FACTOR_EXENTO : CVE_FACTOR_TASA,
          idImpuesto: CVE_IMPUESTO[f.impuesto],
          tipoImpuesto: f.tipo,
          importeBase: String(f.base),
          tasaCuota: f.tasaOCuota === null ? null : String(f.tasaOCuota),
          importeImpuesto: f.importe === null ? null : String(f.importe),
          activo: 1,
        })),
      );
    }
  }
}

/** La pertenencia del emisor/receptor al cliente ya se validó en el use-case. */
export async function createBorrador(
  idUsuario: number,
  data: CrearBorradorData,
  /** Solo para notas de crédito: guardan su total desde el borrador, porque ya apartan saldo de la factura. */
  egreso?: { total: number; tx: Ejecutor },
): Promise<number> {
  const idCondicion = data.idMetodo === 2 ? 2 : 1; // PPD(2)->CREDITO(2), PUE(1)/N(-1)->CONTADO(1)
  const { fecha, hora } = ahoraCfdi();

  const tx = egreso?.tx ?? db;
  const [{ id }] = await tx
    .insert(factura)
    .values({
      idContactoFacturacion: data.idContactoFacturacion,
      idEmpresaEmisora: data.idEmpresaEmisora,
      idUso: data.idUso,
      idFormaPago: data.idFormaPago,
      idMetodo: data.idMetodo,
      idCondicion,
      idMoneda: data.idMoneda,
      idUsuario,
      idTipoComprobante: egreso ? TIPO_COMPROBANTE_EGRESO : TIPO_COMPROBANTE_INGRESO,
      importe: egreso ? String(egreso.total) : null,
      observacion: data.observacion,
      cfdiRelacionado: data.cfdiRelacionado ?? null,
      tipoRelacion: data.tipoRelacion ?? null,
      ...columnasGlobal(data.global),
      fecha,
      hora,
      tipoFactura: 0,
      activo: 1,
      publicoGeneral: 1,
    })
    .returning({ id: factura.id });

  await insertarConceptos(id, data.conceptos, tx);
  return id;
}

function columnasGlobal(global: CrearBorradorData["global"]) {
  if (!global) return {};
  return { globalPeriodicidad: global.periodicidad, globalMeses: global.meses, globalAnio: global.anio };
}

async function borrarConceptos(idFactura: number): Promise<void> {
  const idsConceptos = await db.select({ id: concepto.id }).from(concepto).where(eq(concepto.idFactura, idFactura));
  if (idsConceptos.length > 0) {
    await db.delete(conceptoImpuestos).where(
      inArray(
        conceptoImpuestos.idConcepto,
        idsConceptos.map((c) => c.id),
      ),
    );
  }
  await db.delete(concepto).where(eq(concepto.idFactura, idFactura));
}

/** Reemplaza los conceptos de un borrador (nunca de una factura ya timbrada). */
export async function reemplazarConceptos(idFactura: number, conceptos: ConceptoInput[]): Promise<void> {
  await borrarConceptos(idFactura);
  await insertarConceptos(idFactura, conceptos);
}

/**
 * También limpia `xmlResponse`: si había un XML sellado de un intento de
 * timbrado previo (ver `getXmlPrevio`), editar la cabecera/conceptos lo
 * vuelve obsoleto — reusarlo timbraría datos viejos.
 */
export async function actualizarCabecera(
  idFactura: number,
  data: Omit<CrearBorradorData, "conceptos">,
): Promise<void> {
  const idCondicion = data.idMetodo === 2 ? 2 : 1;
  await db
    .update(factura)
    .set({
      idContactoFacturacion: data.idContactoFacturacion,
      idEmpresaEmisora: data.idEmpresaEmisora,
      idUso: data.idUso,
      idFormaPago: data.idFormaPago,
      idMetodo: data.idMetodo,
      idCondicion,
      idMoneda: data.idMoneda,
      observacion: data.observacion,
      ...columnasGlobal(data.global),
      xmlResponse: null,
    })
    .where(eq(factura.id, idFactura));
}

/** true si el comprobante pertenece al cliente y sigue en borrador (eliminable). */
export async function esBorradorDelCliente(id: number, idCliente: number): Promise<boolean> {
  const [row] = await db
    .select({ id: factura.id })
    .from(factura)
    .innerJoin(empresas, eq(empresas.id, factura.idEmpresaEmisora))
    .where(and(eq(factura.id, id), eq(empresas.idCliente, idCliente), eq(factura.tipoFactura, 0)))
    .limit(1);
  return !!row;
}

/** El CFDI (de este cliente) con este folio fiscal, si existe — para enlazar "factura original" desde el sustituto. */
export async function findFacturaPorFolioFiscal(
  folioFiscal: string,
  idCliente: number,
): Promise<FacturaResumenRelacion | null> {
  const [row] = await db
    .select({ id: factura.id, folioFiscal: factura.folioFiscal })
    .from(factura)
    .innerJoin(empresas, eq(empresas.id, factura.idEmpresaEmisora))
    .where(and(eq(factura.folioFiscal, folioFiscal), eq(empresas.idCliente, idCliente)))
    .limit(1);
  return row?.folioFiscal ? { id: row.id, folioFiscal: row.folioFiscal } : null;
}

/** El CFDI YA TIMBRADO que sustituye a `folioFiscalOriginal` (si ya se timbró) — para el CTA "cancelar la original" desde ella misma. */
export async function findSustitutoTimbrado(
  folioFiscalOriginal: string,
  idCliente: number,
): Promise<FacturaResumenRelacion | null> {
  const [row] = await db
    .select({ id: factura.id, folioFiscal: factura.folioFiscal })
    .from(factura)
    .innerJoin(empresas, eq(empresas.id, factura.idEmpresaEmisora))
    .where(
      and(
        eq(factura.cfdiRelacionado, folioFiscalOriginal),
        eq(factura.tipoRelacion, "04"),
        eq(factura.tipoFactura, 1),
        eq(empresas.idCliente, idCliente),
      ),
    )
    .limit(1);
  return row?.folioFiscal ? { id: row.id, folioFiscal: row.folioFiscal } : null;
}

/**
 * true si `folioFiscal` es el UUID de un CFDI YA TIMBRADO del cliente — usado
 * para exigir, al cancelar con motivo "01" (sustitución), que el folio de
 * sustitución sea real y no un texto capturado a mano sin verificar contra
 * ningún comprobante existente.
 */
export async function existeFacturaTimbradaConFolioFiscal(folioFiscal: string, idCliente: number): Promise<boolean> {
  const [row] = await db
    .select({ id: factura.id })
    .from(factura)
    .innerJoin(empresas, eq(empresas.id, factura.idEmpresaEmisora))
    .where(and(eq(factura.folioFiscal, folioFiscal), eq(empresas.idCliente, idCliente), eq(factura.tipoFactura, 1)))
    .limit(1);
  return !!row;
}

export async function eliminarBorrador(id: number, idCliente: number): Promise<void> {
  const puede = await esBorradorDelCliente(id, idCliente);
  if (!puede) return;
  await borrarConceptos(id);
  await db.delete(factura).where(eq(factura.id, id));
}

/** XML sellado de un intento de timbrado previo, si lo hay (borrador que aún no llega a `tipoFactura=1`). */
export async function getXmlPrevio(idFactura: number): Promise<string | null> {
  const [row] = await db.select({ xmlResponse: factura.xmlResponse }).from(factura).where(eq(factura.id, idFactura)).limit(1);
  return row?.xmlResponse ?? null;
}

/**
 * Guarda el XML ya sellado ANTES de llamar al PAC (patrón de 3 fases): si la
 * llamada de red falla de forma ambigua (timeout), el reintento reutiliza
 * este mismo XML sellado en vez de reconstruirlo con un folio nuevo.
 */
export async function guardarXmlSellado(idFactura: number, xmlSellado: string): Promise<void> {
  await db.update(factura).set({ xmlResponse: xmlSellado }).where(eq(factura.id, idFactura));
}

/** Solo tras un rechazo cierto del PAC: el siguiente intento arma un XML nuevo. */
export async function descartarXmlSellado(idFactura: number): Promise<void> {
  await db
    .update(factura)
    .set({ xmlResponse: null })
    .where(and(eq(factura.id, idFactura), eq(factura.tipoFactura, 0)));
}

export type DatosTimbrado = {
  xmlFinal: string;
  uuid: string;
  fechaTimbrado: string;
  cadenaOriginal: string | null;
  ambiente: "sandbox" | "produccion";
  serie: string | null;
  folio: number;
  emisorNombre: string;
  emisorRfc: string;
  idRegimenEmisor: number;
  receptorNombre: string;
  receptorRfc: string;
  idRegimen: number;
  codigoPostalReceptor: number | null;
  cpExpedicion: number | null;
  importe: number;
};

export async function marcarTimbrada(idFactura: number, d: DatosTimbrado): Promise<void> {
  await db
    .update(factura)
    .set({
      tipoFactura: 1,
      xmlResponse: d.xmlFinal,
      folioFiscal: d.uuid,
      fechaTimbrado: d.fechaTimbrado,
      cadenaOriginal: d.cadenaOriginal,
      ambienteTimbrado: d.ambiente === "produccion" ? "PROD" : "TEST",
      serie: d.serie,
      folio: d.folio,
      emisorNombre: d.emisorNombre,
      emisorRfc: d.emisorRfc,
      idRegimenEmisor: d.idRegimenEmisor,
      nombre: d.receptorNombre,
      rfc: d.receptorRfc,
      idRegimen: d.idRegimen,
      codigoPostal: d.codigoPostalReceptor,
      cpExpedicion: d.cpExpedicion,
      importe: String(d.importe),
      activo: 1,
    })
    .where(eq(factura.id, idFactura));
}

/** XML timbrado (con TFD) para armar la representación impresa (PDF). */
export async function getXmlTimbrado(id: number, idCliente: number): Promise<string | null> {
  const [row] = await db
    .select({ xmlResponse: factura.xmlResponse })
    .from(factura)
    .innerJoin(empresas, eq(empresas.id, factura.idEmpresaEmisora))
    .where(and(eq(factura.id, id), eq(empresas.idCliente, idCliente), eq(factura.tipoFactura, 1)))
    .limit(1);
  return row?.xmlResponse ?? null;
}

/**
 * `estatus` es el crudo de la cancelación: `"cancelada"` la consuma;
 * `"solicitada" | "rechazada" | "plazo_vencido"` la dejan vigente pero con
 * un trámite en curso (ver `EstadoFactura` en `../types`).
 */
export async function marcarCancelacion(
  idFactura: number,
  data: { estatus: string; idMotivoCancelacion: number; fechaCancelacion: string | null; folioSustitucion: string | null; acuse: string | null },
): Promise<void> {
  await db
    .update(factura)
    .set({
      estatusCancelacion: data.estatus,
      idMotivoCancelacion: data.idMotivoCancelacion,
      fechaCancelacion: data.fechaCancelacion,
      folioSustitucion: data.folioSustitucion,
      xmlAcuse: data.acuse,
    })
    .where(eq(factura.id, idFactura));
}

/**
 * Correo ACTUAL del receptor (join en vivo a `contactos_facturacion`, no el
 * snapshot de la factura — el CFDI no imprime el correo, así que no hace
 * falta congelarlo; usar el más reciente es lo correcto para reenviar).
 */
/**
 * Facturas de ingreso timbradas y vigentes en un rango de fecha (por
 * `fechaTimbrado`, formato `YYYY-MM-DD...` que ordena lexicográficamente
 * igual que cronológicamente) — para el paquete contable (Fase D). Excluye
 * canceladas: el contador no necesita el XML/PDF de un CFDI que el SAT ya no
 * reconoce como vigente.
 */
export async function listFacturasTimbradasEnRango(
  idCliente: number,
  desde: string,
  hasta: string,
  idEmpresaEmisora?: number,
  idTipoComprobante: number = TIPO_COMPROBANTE_INGRESO,
): Promise<{ id: number; folioFiscal: string | null }[]> {
  const condiciones = [
    eq(empresas.idCliente, idCliente),
    eq(factura.idTipoComprobante, idTipoComprobante),
    eq(factura.tipoFactura, 1),
    sql`coalesce(${factura.estatusCancelacion}, '') <> 'cancelada'`,
    gte(factura.fechaTimbrado, desde),
    lte(factura.fechaTimbrado, `${hasta}T23:59:59`),
  ];
  if (idEmpresaEmisora) condiciones.push(eq(factura.idEmpresaEmisora, idEmpresaEmisora));

  const rows = await db
    .select({ id: factura.id, folioFiscal: factura.folioFiscal })
    .from(factura)
    .innerJoin(empresas, eq(empresas.id, factura.idEmpresaEmisora))
    .where(and(...condiciones))
    .orderBy(factura.id);

  return rows;
}

export async function getEmailReceptorActual(idFactura: number, idCliente: number): Promise<string | null> {
  const [row] = await db
    .select({ email: contactosFacturacion.email })
    .from(factura)
    .innerJoin(empresas, eq(empresas.id, factura.idEmpresaEmisora))
    .innerJoin(contactosFacturacion, eq(contactosFacturacion.id, factura.idContactoFacturacion))
    .where(and(eq(factura.id, idFactura), eq(empresas.idCliente, idCliente)))
    .limit(1);
  return row?.email ?? null;
}
