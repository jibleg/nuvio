import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { empresas, factura } from "@/lib/db/schema";
import {
  TIPO_COMPROBANTE_EGRESO,
  type CrearBorradorData,
  type NotaAplicada,
  type NotaCreditoListItem,
} from "../types";
import { createBorrador, listComprobantes, toEstado } from "./facturas-repository";

/**
 * Notas de crédito: comprobantes de egreso ligados a su factura por el folio
 * fiscal. Una nota cuenta desde que es borrador (aparta su parte, igual que un
 * borrador de pago) y deja de contar al cancelarse ante el SAT o al eliminarla.
 */
export const notasVivasSql = sql<string>`(
    select coalesce(sum(nota_viva.importe), 0)
      from cfdi.factura as nota_viva
     where nota_viva.cfdi_relacionado = ${factura.folioFiscal}
       and nota_viva.cve_tipo_comprobante = ${TIPO_COMPROBANTE_EGRESO}
       and coalesce(nota_viva.estatus_cancelacion, '') <> 'cancelada'
  )`;

export async function listNotasCredito(idCliente: number): Promise<NotaCreditoListItem[]> {
  const notas = await listComprobantes(idCliente, TIPO_COMPROBANTE_EGRESO);
  const folios = [...new Set(notas.flatMap((n) => n.cfdiRelacionado ?? []))];
  const originales =
    folios.length === 0
      ? []
      : await db
          .select({ id: factura.id, serie: factura.serie, folio: factura.folio, folioFiscal: factura.folioFiscal })
          .from(factura)
          .innerJoin(empresas, eq(empresas.id, factura.idEmpresaEmisora))
          .where(and(eq(empresas.idCliente, idCliente), inArray(factura.folioFiscal, folios)));
  const porFolio = new Map(originales.map(({ folioFiscal, ...o }) => [folioFiscal, o]));
  return notas.map(({ cfdiRelacionado, ...n }) => ({ ...n, facturaOriginal: porFolio.get(cfdiRelacionado) ?? null }));
}

/** Notas no canceladas de una factura, las que reducen lo que se debe de ella. */
export async function listNotasDeFactura(folioFiscal: string, idCliente: number): Promise<NotaAplicada[]> {
  const rows = await db
    .select({
      id: factura.id,
      tipoFactura: factura.tipoFactura,
      estatusCancelacion: factura.estatusCancelacion,
      serie: factura.serie,
      folio: factura.folio,
      fechaTimbrado: factura.fechaTimbrado,
      total: factura.importe,
    })
    .from(factura)
    .innerJoin(empresas, eq(empresas.id, factura.idEmpresaEmisora))
    .where(
      and(
        eq(empresas.idCliente, idCliente),
        eq(factura.cfdiRelacionado, folioFiscal),
        eq(factura.idTipoComprobante, TIPO_COMPROBANTE_EGRESO),
        sql`${factura.estatusCancelacion} is distinct from 'cancelada'`,
      ),
    )
    .orderBy(desc(factura.id));
  return rows.map(({ tipoFactura, estatusCancelacion, total, ...n }) => ({
    ...n,
    estado: toEstado(tipoFactura, estatusCancelacion),
    total: Number(total ?? 0),
  }));
}

/**
 * Crea el borrador si cabe en lo que queda por acreditar de la factura. El
 * candado sobre la original evita que dos notas simultáneas (o una nota y un
 * pago) usen el mismo saldo; por eso se suma en una sentencia posterior a él.
 */
export async function crearNotaCredito(
  idUsuario: number,
  idFacturaOriginal: number,
  data: CrearBorradorData,
  total: number,
): Promise<{ id: number } | { disponible: number }> {
  return db.transaction(async (tx) => {
    await tx.select({ id: factura.id }).from(factura).where(eq(factura.id, idFacturaOriginal)).for("update");
    const [original] = await tx
      .select({ total: factura.importe, acreditado: notasVivasSql })
      .from(factura)
      .innerJoin(empresas, eq(empresas.id, factura.idEmpresaEmisora))
      .where(eq(factura.id, idFacturaOriginal));
    const disponible = Math.round((Number(original?.total ?? 0) - Number(original?.acreditado ?? 0)) * 100) / 100;
    if (total > disponible) return { disponible };
    return { id: await createBorrador(idUsuario, data, { total, tx }) };
  });
}
