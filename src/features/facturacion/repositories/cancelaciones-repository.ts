import { and, asc, desc, eq, gt, inArray, isNotNull, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { cancelacionNotificacion, cancelacionProgramacion, clientes, empresas, factura } from "@/lib/db/schema";
import type { MomentoMexico } from "@/lib/cfdi/fecha";
import {
  ESTATUS_POR_CONFIRMAR,
  TIPO_COMPROBANTE_EGRESO,
  TIPO_COMPROBANTE_PAGO,
  type ProgramacionCancelaciones,
  type SolicitudCancelacion,
} from "../types";

/** Las ya resueltas salen de la tarjeta del tablero pasado este plazo; las que esperan respuesta se quedan. */
const DIAS_VISIBLES = 90;

const PROGRAMACION_POR_DEFECTO: ProgramacionCancelaciones = {
  activo: true,
  hora: "06:00",
  dias: [0, 1, 2, 3, 4, 5, 6],
  ultima: null,
};

export async function getProgramacion(idCliente: number): Promise<ProgramacionCancelaciones> {
  const [row] = await db
    .select()
    .from(cancelacionProgramacion)
    .where(eq(cancelacionProgramacion.idCliente, idCliente))
    .limit(1);
  if (!row) return PROGRAMACION_POR_DEFECTO;
  return {
    activo: row.activo === 1,
    hora: row.hora,
    dias: row.dias,
    ultima: row.ultimaEjecucion
      ? {
          fecha: row.ultimaEjecucion.toISOString(),
          revisadas: row.revisadas,
          actualizadas: row.actualizadas,
          errores: row.errores,
        }
      : null,
  };
}

export async function guardarProgramacion(
  idCliente: number,
  datos: { activo: boolean; hora: string; dias: number[] },
): Promise<void> {
  const valores = { activo: datos.activo ? 1 : 0, hora: datos.hora, dias: datos.dias };
  await db
    .insert(cancelacionProgramacion)
    .values({ idCliente, ...valores })
    .onConflictDoUpdate({ target: cancelacionProgramacion.idCliente, set: valores });
}

/**
 * Aparta y devuelve los tenants a los que ya les toca la revisión de hoy. El
 * UPDATE marca el día en la misma sentencia, así que aunque dos procesos
 * pregunten a la vez (un reinicio de PM2, por ejemplo) solo uno se la lleva.
 * Se compara `hora <=` y no `=`: si el servidor estaba apagado a la hora
 * exacta, la revisión corre en cuanto vuelve, el mismo día.
 */
export async function apartarRevisionesPendientes(ahora: MomentoMexico): Promise<number[]> {
  await db.execute(sql`
    insert into ${cancelacionProgramacion} (cve_cliente)
    select ${clientes.id} from ${clientes} where ${clientes.activo} = 1
    on conflict do nothing`);

  const rows = await db
    .update(cancelacionProgramacion)
    .set({ ultimoDia: ahora.dia })
    .where(
      and(
        eq(cancelacionProgramacion.activo, 1),
        sql`${ahora.diaSemana} = any(${cancelacionProgramacion.dias})`,
        sql`${cancelacionProgramacion.hora} <= ${ahora.hora}`,
        sql`${cancelacionProgramacion.ultimoDia} is distinct from ${ahora.dia}::date`,
        sql`exists (select 1 from ${clientes} where ${clientes.id} = ${cancelacionProgramacion.idCliente} and ${clientes.activo} = 1)`,
      ),
    )
    .returning({ idCliente: cancelacionProgramacion.idCliente });
  return rows.map((r) => r.idCliente);
}

export async function registrarResultadoRevision(
  idCliente: number,
  resultado: { revisadas: number; actualizadas: number; errores: number },
): Promise<void> {
  await db
    .update(cancelacionProgramacion)
    .set({ ultimaEjecucion: new Date(), ...resultado })
    .where(eq(cancelacionProgramacion.idCliente, idCliente));
}

/**
 * Facturas y complementos con una cancelación sin confirmar. Fuera quedan los
 * que no se pueden consultar (históricas sin contacto o sin ambiente grabado):
 * fallarían en cada corrida sin remedio.
 */
export async function listDocumentosPorConfirmar(idCliente: number): Promise<number[]> {
  const rows = await db
    .select({ id: factura.id })
    .from(factura)
    .innerJoin(empresas, eq(empresas.id, factura.idEmpresaEmisora))
    .where(
      and(
        eq(empresas.idCliente, idCliente),
        eq(factura.tipoFactura, 1),
        inArray(factura.estatusCancelacion, [...ESTATUS_POR_CONFIRMAR]),
        isNotNull(factura.folioFiscal),
        isNotNull(factura.idContactoFacturacion),
        isNotNull(factura.ambienteTimbrado),
      ),
    )
    .orderBy(asc(factura.id));
  return rows.map((r) => r.id);
}

/**
 * Guarda la respuesta del SAT y deja constancia en la bitácora, juntas o
 * ninguna. Devuelve `false` sin escribir si el estatus ya no es el que se
 * consultó: mientras el SAT respondía, alguien pudo verificarla a mano o
 * volver a solicitar la cancelación.
 */
export async function resolverCancelacion(
  idFactura: number,
  anterior: string,
  nuevo: string,
  detalleSat: string | null,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const cambiadas = await tx
      .update(factura)
      .set({ estatusCancelacion: nuevo })
      .where(and(eq(factura.id, idFactura), eq(factura.estatusCancelacion, anterior)))
      .returning({ id: factura.id });
    if (cambiadas.length === 0) return false;
    await tx
      .insert(cancelacionNotificacion)
      .values({ idFactura, estatus: nuevo, detalleSat: detalleSat?.slice(0, 100) || null });
    return true;
  });
}

/**
 * Solicitudes para el tablero: una fila por documento, con las resueltas más
 * recientes primero y después las que siguen en espera. Una cancelación que el
 * SAT aceptó al instante no aparece: nunca esperó respuesta de nadie, así que
 * no tiene bitácora.
 */
export async function listSolicitudesCancelacion(idCliente: number): Promise<SolicitudCancelacion[]> {
  const ultima = db
    .selectDistinctOn([cancelacionNotificacion.idFactura], {
      idFactura: cancelacionNotificacion.idFactura,
      estatus: cancelacionNotificacion.estatus,
      detalleSat: cancelacionNotificacion.detalleSat,
      fecha: cancelacionNotificacion.fecha,
    })
    .from(cancelacionNotificacion)
    .orderBy(cancelacionNotificacion.idFactura, desc(cancelacionNotificacion.fecha), desc(cancelacionNotificacion.id))
    .as("ultima");

  const rows = await db
    .select({
      id: factura.id,
      idTipoComprobante: factura.idTipoComprobante,
      serie: factura.serie,
      folio: factura.folio,
      folioFiscal: factura.folioFiscal,
      receptorNombre: factura.nombre,
      total: factura.importe,
      estatus: factura.estatusCancelacion,
      solicitadaEl: factura.fechaCancelacion,
      detalleSat: ultima.detalleSat,
      resueltaEl: ultima.fecha,
    })
    .from(factura)
    .innerJoin(empresas, eq(empresas.id, factura.idEmpresaEmisora))
    // Si se volvió a solicitar tras un rechazo, la bitácora vieja ya no describe el estatus actual.
    .leftJoin(ultima, and(eq(ultima.idFactura, factura.id), eq(ultima.estatus, factura.estatusCancelacion)))
    .where(
      and(
        eq(empresas.idCliente, idCliente),
        eq(factura.tipoFactura, 1),
        or(
          inArray(factura.estatusCancelacion, [...ESTATUS_POR_CONFIRMAR]),
          and(
            inArray(factura.estatusCancelacion, ["cancelada", "rechazada"]),
            gt(ultima.fecha, sql`now() - make_interval(days => ${DIAS_VISIBLES})`),
          ),
        ),
      ),
    )
    .orderBy(sql`${ultima.fecha} desc nulls last`, desc(factura.id));

  return rows.map((r) => {
    const esPago = r.idTipoComprobante === TIPO_COMPROBANTE_PAGO;
    return {
      id: r.id,
      tipo: esPago ? "pago" : r.idTipoComprobante === TIPO_COMPROBANTE_EGRESO ? "nota" : "factura",
      serie: r.serie,
      folio: r.folio,
      folioFiscal: r.folioFiscal,
      receptorNombre: r.receptorNombre,
      total: esPago || r.total === null ? null : Number(r.total),
      estatus: r.estatus as string,
      detalleSat: r.detalleSat,
      solicitadaEl: r.solicitadaEl,
      resueltaEl: r.resueltaEl?.toISOString() ?? null,
    };
  });
}
