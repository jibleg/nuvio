import { and, asc, eq, ilike, ne, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/lib/db";
import { productos, servicio, unidad } from "@/lib/db/schema";
import type { ImpuestosConcepto, TratamientoIva } from "@/lib/cfdi/impuestos";
import type {
  ProductoBusquedaItem,
  ProductoFormData,
  ProductoListItem,
  TipoProducto,
  UpdateProductoData,
} from "../types";

const LIMITE_BUSQUEDA = 20;
const LOTE_INSERCION = 500;

function toTipo(valor: number): TipoProducto {
  return valor === 2 ? "servicio" : "producto";
}

function toTipoValor(tipo: TipoProducto): number {
  return tipo === "servicio" ? 2 : 1;
}

const columnas = {
  id: productos.id,
  tipo: productos.tipo,
  codigo: productos.codigo,
  descripcion: productos.descripcion,
  idServicio: productos.idServicio,
  claveProdServ: servicio.clave,
  descripcionProdServ: servicio.descripcion,
  idUnidad: productos.idUnidad,
  claveUnidad: unidad.clave,
  descripcionUnidad: unidad.descripcion,
  precio: productos.precio,
  iva: productos.iva,
  retencionIva: productos.retencionIva,
  retencionIsr: productos.retencionIsr,
  activo: productos.activo,
};

type Fila = {
  id: number;
  tipo: number;
  codigo: string | null;
  descripcion: string;
  idServicio: number;
  claveProdServ: string;
  descripcionProdServ: string | null;
  idUnidad: number;
  claveUnidad: string;
  descripcionUnidad: string | null;
  precio: string;
  iva: TratamientoIva;
  retencionIva: string | null;
  retencionIsr: string | null;
  activo: number;
};

function toImpuestos(fila: Fila): ImpuestosConcepto {
  return {
    iva: fila.iva,
    retencionIva: fila.retencionIva === null ? null : Number(fila.retencionIva),
    retencionIsr: fila.retencionIsr === null ? null : Number(fila.retencionIsr),
  };
}

function toListItem(fila: Fila): ProductoListItem {
  return {
    ...fila,
    tipo: toTipo(fila.tipo),
    precio: Number(fila.precio),
    ...toImpuestos(fila),
    activo: fila.activo !== 0,
  };
}

function seleccionar(filtro: SQL | undefined) {
  return db
    .select(columnas)
    .from(productos)
    .innerJoin(servicio, eq(servicio.id, productos.idServicio))
    .innerJoin(unidad, eq(unidad.id, productos.idUnidad))
    .where(filtro);
}

export async function listProductos(idCliente: number): Promise<ProductoListItem[]> {
  const filas = await seleccionar(eq(productos.idCliente, idCliente)).orderBy(
    asc(productos.descripcion),
  );
  return filas.map(toListItem);
}

/** Typeahead de "Agregar concepto": solo productos activos, por descripción o código. */
export async function buscarProductos(idCliente: number, query: string): Promise<ProductoBusquedaItem[]> {
  const q = query.trim();
  const filas = await seleccionar(
    and(
      eq(productos.idCliente, idCliente),
      eq(productos.activo, 1),
      or(ilike(productos.descripcion, `%${q}%`), ilike(productos.codigo, `${q}%`)),
    ),
  )
    .orderBy(asc(productos.descripcion))
    .limit(LIMITE_BUSQUEDA);

  return filas.map((fila) => ({
    id: fila.id,
    clave: fila.codigo ?? fila.claveProdServ,
    descripcion: fila.descripcion,
    idServicio: fila.idServicio,
    claveProdServ: fila.claveProdServ,
    idUnidad: fila.idUnidad,
    claveUnidad: fila.claveUnidad,
    precio: Number(fila.precio),
    ...toImpuestos(fila),
  }));
}

/** ¿Otro producto del tenant ya usa este código? (insensible a mayúsculas, igual que el índice único). */
export async function existeCodigo(idCliente: number, codigo: string, exceptoId?: number): Promise<boolean> {
  const [fila] = await db
    .select({ id: productos.id })
    .from(productos)
    .where(
      and(
        eq(productos.idCliente, idCliente),
        sql`upper(${productos.codigo}) = ${codigo.toUpperCase()}`,
        exceptoId === undefined ? undefined : ne(productos.id, exceptoId),
      ),
    )
    .limit(1);
  return fila !== undefined;
}

function toValores(form: ProductoFormData) {
  return {
    tipo: toTipoValor(form.tipo),
    codigo: form.codigo,
    descripcion: form.descripcion,
    idServicio: form.idServicio,
    idUnidad: form.idUnidad,
    precio: form.precio.toFixed(4),
    iva: form.iva,
    retencionIva: form.retencionIva === null ? null : String(form.retencionIva),
    retencionIsr: form.retencionIsr === null ? null : String(form.retencionIsr),
  };
}

export async function createProducto(idCliente: number, form: ProductoFormData): Promise<number> {
  const [{ id }] = await db
    .insert(productos)
    .values({ idCliente, ...toValores(form), activo: 1 })
    .returning({ id: productos.id });
  return id;
}

/** Alta masiva: todo o nada. Un código que alguien más registró entretanto se omite. Devuelve cuántos se crearon. */
export async function createProductos(idCliente: number, forms: ProductoFormData[]): Promise<number> {
  return db.transaction(async (tx) => {
    let creados = 0;
    for (let i = 0; i < forms.length; i += LOTE_INSERCION) {
      const filas = await tx
        .insert(productos)
        .values(forms.slice(i, i + LOTE_INSERCION).map((form) => ({ idCliente, ...toValores(form), activo: 1 })))
        .onConflictDoNothing()
        .returning({ id: productos.id });
      creados += filas.length;
    }
    return creados;
  });
}

export async function updateProducto(id: number, idCliente: number, data: UpdateProductoData): Promise<void> {
  await db
    .update(productos)
    .set({ ...toValores(data), activo: data.activo ? 1 : 0 })
    .where(and(eq(productos.id, id), eq(productos.idCliente, idCliente)));
}
