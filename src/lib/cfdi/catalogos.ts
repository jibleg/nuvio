import { and, asc, desc, eq, ilike, inArray, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { formaPago, metodoPago, moneda, motivoCancelacion, regimenFiscal, servicio, unidad, uso } from "@/lib/db/schema";

/**
 * Lectura de los catálogos SAT ya sembrados en la BD (regímenes, usos,
 * formas/métodos de pago, moneda, claves de producto/servicio y de unidad).
 * Vive en `lib` (no en una feature) porque lo consumen varias: `sucursales`
 * y `contactos-facturacion` (régimen fiscal de emisor/receptor) y
 * `facturacion` (todo lo demás).
 */

export type CatalogoItem = { id: number; clave: string; descripcion: string | null };

export async function listRegimenesFiscales(): Promise<CatalogoItem[]> {
  return db
    .select({ id: regimenFiscal.id, clave: regimenFiscal.clave, descripcion: regimenFiscal.descripcion })
    .from(regimenFiscal)
    .where(eq(regimenFiscal.activo, 1))
    .orderBy(asc(regimenFiscal.clave));
}

export async function listUsosCfdi(): Promise<CatalogoItem[]> {
  return db
    .select({ id: uso.id, clave: uso.clave, descripcion: uso.descripcion })
    .from(uso)
    .where(eq(uso.activo, 1))
    .orderBy(asc(uso.clave));
}

/**
 * Uso de CFDI para un egreso: "Devoluciones, descuentos o bonificaciones", o
 * "Sin efectos fiscales" si el régimen del receptor no lo admite (asalariados,
 * público en general…). `null` si el catálogo no los trae.
 */
export async function getUsoEgreso(idRegimen: number): Promise<number | null> {
  const [regimen, usos] = await Promise.all([
    db.select({ clave: regimenFiscal.clave }).from(regimenFiscal).where(eq(regimenFiscal.id, idRegimen)).limit(1),
    db
      .select({ id: uso.id, clave: uso.clave, regimenes: uso.regimenes })
      .from(uso)
      .where(and(eq(uso.activo, 1), inArray(uso.clave, ["G02", "S01"]))),
  ]);
  const g02 = usos.find((u) => u.clave === "G02");
  const admitidos = g02?.regimenes?.split(",").map((r) => r.trim()) ?? [];
  if (g02 && regimen[0] && admitidos.includes(regimen[0].clave)) return g02.id;
  return usos.find((u) => u.clave === "S01")?.id ?? null;
}

export async function listFormasPago(): Promise<CatalogoItem[]> {
  return db
    .select({ id: formaPago.id, clave: formaPago.clave, descripcion: formaPago.descripcion })
    .from(formaPago)
    .where(eq(formaPago.activo, 1))
    .orderBy(asc(formaPago.clave));
}

export type MetodoPagoItem = CatalogoItem & { idCondicion: number };

export async function listMetodosPago(): Promise<MetodoPagoItem[]> {
  return db
    .select({ id: metodoPago.id, clave: metodoPago.clave, descripcion: metodoPago.descripcion, idCondicion: metodoPago.idCondicion })
    .from(metodoPago)
    .where(eq(metodoPago.activo, 1))
    .orderBy(asc(metodoPago.clave));
}

export async function listMonedas(): Promise<CatalogoItem[]> {
  return db
    .select({ id: moneda.id, clave: moneda.clave, descripcion: moneda.descripcion })
    .from(moneda)
    .where(eq(moneda.activo, 1))
    .orderBy(asc(moneda.clave));
}

export async function listMotivosCancelacion(): Promise<CatalogoItem[]> {
  return db
    .select({ id: motivoCancelacion.id, clave: motivoCancelacion.clave, descripcion: motivoCancelacion.descripcion })
    .from(motivoCancelacion)
    .where(eq(motivoCancelacion.activo, 1))
    .orderBy(asc(motivoCancelacion.clave));
}

const MIN_QUERY = 2;
const LIMITE_BUSQUEDA = 20;

/** Typeahead sobre `c_ClaveProdServ` (52,514 filas) — acelerado por índice trigram. */
export async function buscarClaveProdServ(query: string): Promise<CatalogoItem[]> {
  const q = query.trim();
  if (q.length < MIN_QUERY) return [];
  return db
    .select({ id: servicio.id, clave: servicio.clave, descripcion: servicio.descripcion })
    .from(servicio)
    .where(and(eq(servicio.activo, 1), or(ilike(servicio.descripcion, `%${q}%`), ilike(servicio.clave, `${q}%`))))
    .orderBy(asc(servicio.descripcion))
    .limit(LIMITE_BUSQUEDA);
}

/** Typeahead sobre `c_ClaveUnidad` (2,419 filas) — acelerado por índice trigram. */
export async function buscarClaveUnidad(query: string): Promise<CatalogoItem[]> {
  const q = query.trim();
  if (q.length < MIN_QUERY) return [];
  return db
    .select({ id: unidad.id, clave: unidad.clave, descripcion: unidad.descripcion })
    .from(unidad)
    .where(and(eq(unidad.activo, 1), or(ilike(unidad.descripcion, `%${q}%`), ilike(unidad.clave, `${q}%`))))
    .orderBy(asc(unidad.descripcion))
    .limit(LIMITE_BUSQUEDA);
}

/** Clave SAT → id, para resolver muchas de una vez (importación desde Excel). */
export async function buscarServiciosPorClave(claves: string[]): Promise<Map<string, number>> {
  const filas = await db
    .select({ id: servicio.id, clave: servicio.clave })
    .from(servicio)
    .where(and(eq(servicio.activo, 1), inArray(servicio.clave, [...new Set(claves)])));
  return new Map(filas.map((f) => [f.clave, f.id]));
}

export async function buscarUnidadesPorClave(claves: string[]): Promise<Map<string, number>> {
  const filas = await db
    .select({ id: unidad.id, clave: unidad.clave })
    .from(unidad)
    .where(and(eq(unidad.activo, 1), inArray(unidad.clave, [...new Set(claves)])))
    // El catálogo trae H87 dos veces: al armar el mapa gana la última, la de id menor.
    .orderBy(desc(unidad.id));
  return new Map(filas.map((f) => [f.clave, f.id]));
}
