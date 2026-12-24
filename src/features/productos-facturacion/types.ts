import type { CatalogoItem } from "@/lib/cfdi/catalogos";
import type { ImpuestosConcepto } from "@/lib/cfdi/impuestos";

/**
 * Producto o servicio que el tenant factura de forma habitual. Vive en
 * `cfdi.productos` y solo prellena conceptos de factura: el concepto
 * timbrado guarda su propia copia de los datos, así que editar un producto
 * nunca altera facturas ya emitidas.
 */
export type TipoProducto = "producto" | "servicio";

export type ProductoListItem = ImpuestosConcepto & {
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
  activo: boolean;
};

export type ProductoFormData = ImpuestosConcepto & {
  tipo: TipoProducto;
  codigo: string | null;
  descripcion: string;
  idServicio: number;
  idUnidad: number;
  precio: number;
};

export type UpdateProductoData = ProductoFormData & { activo: boolean };

/**
 * Resultado del buscador de "Agregar concepto" en Facturación. Extiende
 * `CatalogoItem` para reutilizar `ClaveSearchInput`: `clave` es el código
 * interno (o la clave SAT si no hay código).
 */
export type ProductoBusquedaItem = CatalogoItem & ImpuestosConcepto & {
  idServicio: number;
  claveProdServ: string;
  idUnidad: number;
  claveUnidad: string;
  precio: number;
};

/** Lo que devuelve el formulario al guardar: basta para prellenar un concepto sin volver a consultarlo. */
export type ProductoGuardado = ProductoFormData & { claveProdServ: string; claveUnidad: string };

export type ProductoMutationResult =
  | { ok: true; id: number }
  | { ok: false; error: string };
