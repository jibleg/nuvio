"use server";

import { revalidatePath } from "next/cache";
import { ROUTES } from "@/config/routes";
import { requirePermission } from "@/features/auth";
import { buscarClaveProdServ, buscarClaveUnidad, type CatalogoItem } from "@/lib/cfdi/catalogos";
import { filasImportacionSchema, type FilaImportacion, type ImportacionResult } from "@/lib/importacion";
import { PRODUCTOS_MANAGE, PRODUCTOS_VIEW } from "./permisos";
import {
  productoFormSchema,
  updateProductoSchema,
  type ProductoFormInput,
  type UpdateProductoInput,
} from "./schemas";
import { importarProductosUseCase } from "./use-cases/importar-productos";
import { createProductoUseCase, updateProductoUseCase } from "./use-cases/guardar-producto";

export type ProductoActionResult = { error: string } | { id: number };

export async function buscarClaveProdServProductoAction(query: string): Promise<CatalogoItem[]> {
  await requirePermission(PRODUCTOS_VIEW);
  return buscarClaveProdServ(query);
}

export async function buscarClaveUnidadProductoAction(query: string): Promise<CatalogoItem[]> {
  await requirePermission(PRODUCTOS_VIEW);
  return buscarClaveUnidad(query);
}

export async function createProductoAction(input: ProductoFormInput): Promise<ProductoActionResult> {
  const session = await requirePermission(PRODUCTOS_MANAGE);

  const parsed = productoFormSchema.safeParse(input);
  if (!parsed.success) return { error: "Revisa los datos del formulario." };

  const result = await createProductoUseCase(parsed.data, session.cliente.id);
  if (!result.ok) return { error: result.error };

  revalidatePath(ROUTES.productosServicios);
  return { id: result.id };
}

export async function updateProductoAction(id: number, input: UpdateProductoInput): Promise<ProductoActionResult> {
  const session = await requirePermission(PRODUCTOS_MANAGE);

  const parsed = updateProductoSchema.safeParse(input);
  if (!parsed.success) return { error: "Revisa los datos del formulario." };

  const result = await updateProductoUseCase(id, parsed.data, session.cliente.id);
  if (!result.ok) return { error: result.error };

  revalidatePath(ROUTES.productosServicios);
  return { id: result.id };
}

/** Alta masiva del catálogo desde Excel. Con `confirmar: false` solo revisa el archivo, sin guardar. */
export async function importarProductosAction(filas: FilaImportacion[], confirmar: boolean): Promise<ImportacionResult> {
  const session = await requirePermission(PRODUCTOS_MANAGE);

  const parsed = filasImportacionSchema.safeParse(filas);
  if (!parsed.success) return { ok: false, error: "El archivo tiene demasiados registros o textos demasiado largos." };

  const revision = await importarProductosUseCase(parsed.data, session.cliente.id, confirmar === true);
  if (confirmar) revalidatePath(ROUTES.productosServicios);
  return { ok: true, revision };
}
