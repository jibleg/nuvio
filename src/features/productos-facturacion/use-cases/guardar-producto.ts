import {
  createProducto,
  existeCodigo,
  updateProducto,
} from "../repositories/productos-repository";
import type { ProductoFormData, ProductoMutationResult, UpdateProductoData } from "../types";

const CODIGO_DUPLICADO = "Ya existe otro producto con ese código.";

export async function createProductoUseCase(
  data: ProductoFormData,
  idCliente: number,
): Promise<ProductoMutationResult> {
  if (data.codigo && (await existeCodigo(idCliente, data.codigo))) {
    return { ok: false, error: CODIGO_DUPLICADO };
  }
  const id = await createProducto(idCliente, data);
  return { ok: true, id };
}

export async function updateProductoUseCase(
  id: number,
  data: UpdateProductoData,
  idCliente: number,
): Promise<ProductoMutationResult> {
  if (data.codigo && (await existeCodigo(idCliente, data.codigo, id))) {
    return { ok: false, error: CODIGO_DUPLICADO };
  }
  await updateProducto(id, idCliente, data);
  return { ok: true, id };
}
