import type { CatalogoItem } from "@/lib/cfdi/catalogos";

/**
 * Producto o servicio que el tenant factura de forma habitual. Vive en
 * `cfdi.productos` y solo prellena conceptos de factura: el concepto
 * timbrado guarda su propia copia de los datos, así que editar un producto
 * nunca altera facturas ya emitidas.
 */
export type TipoProducto = "producto" | "servicio";

export type ProductoListItem = {
  id: number;
  tipo: TipoProducto;
  codigo: string | null;
  descripcion: string;
  idServicio: number;
  claveProdServ: string;
  descripcionProdServ: string | null;
  idUnidad: number;
  claveUnidad: string;
  descripcionUnidad: string | null;
  precio: number;
  /** true = IVA 16% trasladado; false = no objeto de impuesto. */
  gravado: boolean;
  activo: boolean;
};

export type ProductoFormData = {
  tipo: TipoProducto;
  codigo: string | null;
  descripcion: string;
  idServicio: number;
  idUnidad: number;
  precio: number;
  gravado: boolean;
};

export type UpdateProductoData = ProductoFormData & { activo: boolean };

/**
 * Resultado del buscador de "Agregar concepto" en Facturación. Extiende
 * `CatalogoItem` para reutilizar `ClaveSearchInput`: `clave` es el código
 * interno (o la clave SAT si no hay código).
 */
export type ProductoBusquedaItem = CatalogoItem & {
  idServicio: number;
  claveProdServ: string;
  idUnidad: number;
  claveUnidad: string;
  precio: number;
  gravado: boolean;
};

export type ProductoMutationResult =
  | { ok: true; id: number }
  | { ok: false; error: string };
