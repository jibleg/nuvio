import { buscarProductos, listProductos } from "./repositories/productos-repository";
import type { ProductoBusquedaItem, ProductoListItem } from "./types";

const MIN_QUERY = 2;

export function getProductosList(idCliente: number): Promise<ProductoListItem[]> {
  return listProductos(idCliente);
}

/** Buscador del catálogo para "Agregar concepto" (`@/features/facturacion`). */
export async function buscarProductosCatalogo(idCliente: number, query: string): Promise<ProductoBusquedaItem[]> {
  if (query.trim().length < MIN_QUERY) return [];
  return buscarProductos(idCliente, query);
}
