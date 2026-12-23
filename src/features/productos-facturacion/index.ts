/**
 * Catálogo de productos y servicios que el tenant factura de forma habitual
 * (`cfdi.productos`). Solo prellena conceptos de `@/features/facturacion`;
 * nunca se liga a facturas ya emitidas. Lectura con `catalogos.cfdi`,
 * mutaciones con `catalogos.cfdi.write`.
 */
export { getProductosList, buscarProductosCatalogo } from "./queries";
export { ProductosAdmin } from "./components/ProductosAdmin";
export { PRODUCTOS_VIEW, PRODUCTOS_MANAGE } from "./permisos";
export type { ProductoBusquedaItem, ProductoListItem, TipoProducto } from "./types";
