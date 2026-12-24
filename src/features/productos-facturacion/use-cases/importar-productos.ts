import { buscarServiciosPorClave, buscarUnidadesPorClave } from "@/lib/cfdi/catalogos";
import { TASAS_RETENCION_ISR, TASAS_RETENCION_IVA, type TratamientoIva } from "@/lib/cfdi/impuestos";
import { conCeros, motivoZod, normalizar, type FilaImportacion, type RevisionImportacion } from "@/lib/importacion";
import { COLUMNAS_PRODUCTOS } from "../importacion-columnas";
import { createProductos, listProductos } from "../repositories/productos-repository";
import { productoFormSchema } from "../schemas";
import type { ProductoFormData, TipoProducto } from "../types";

const LARGO_CLAVE_SAT = 8;
/** Holgura para aceptar 10.67 o 10.66 por 10.6667. */
const TOLERANCIA_TASA = 0.0001;

/** "$1,500.00" → 1500. Vacío o texto → NaN. */
function aNumero(texto: string): number {
  const limpio = texto.replace(/[$,%\s]/g, "");
  return limpio === "" ? Number.NaN : Number(limpio);
}

/** Un porcentaje puede venir como 16, "16%" o 0.16 (celda con formato de porcentaje). */
function aIva(texto: string): TratamientoIva | undefined {
  const plano = normalizar(texto);
  if (plano === "") return "16";
  if (plano === "exento") return "exento";
  if (plano === "noobjeto") return "no_objeto";
  const n = aNumero(texto);
  if (n === 16 || n === 0.16) return "16";
  if (n === 8 || n === 0.08) return "8";
  return n === 0 ? "0" : undefined;
}

/** `null` = sin retención; `undefined` = la tasa no existe. */
function aRetencion(texto: string, tasas: readonly number[]): number | null | undefined {
  if (texto === "") return null;
  const n = aNumero(texto);
  if (n === 0) return null;
  return tasas.find((t) => Math.abs(n / 100 - t) < TOLERANCIA_TASA) ?? tasas.find((t) => Math.abs(n - t) < TOLERANCIA_TASA);
}

function aTipo(texto: string, claveSat: string): TipoProducto | undefined {
  const plano = normalizar(texto);
  // Los segmentos 70 en adelante del catálogo SAT son servicios.
  if (plano === "") return Number(claveSat.slice(0, 2)) >= 70 ? "servicio" : "producto";
  return plano === "producto" || plano === "servicio" ? plano : undefined;
}

/** Sin código no hay otra identidad que la descripción; así, reimportar el mismo archivo no duplica. */
function identidad(p: Pick<ProductoFormData, "codigo" | "descripcion">): string {
  return p.codigo ? `codigo:${p.codigo.toUpperCase()}` : `descripcion:${p.descripcion.trim().toLowerCase()}`;
}

export async function importarProductosUseCase(
  filas: FilaImportacion[],
  idCliente: number,
  confirmar: boolean,
): Promise<RevisionImportacion> {
  const claveSat = (f: FilaImportacion) => conCeros(f.valores.claveSat ?? "", LARGO_CLAVE_SAT);
  const claveUnidad = (f: FilaImportacion) => (f.valores.unidadSat ?? "").toUpperCase();
  const [servicios, unidades, existentes] = await Promise.all([
    buscarServiciosPorClave(filas.map(claveSat)),
    buscarUnidadesPorClave(filas.map(claveUnidad)),
    listProductos(idCliente),
  ]);

  const vistos = new Set(existentes.map(identidad));
  const nuevos: ProductoFormData[] = [];
  const revision: RevisionImportacion = { nuevos: 0, omitidos: [], errores: [] };

  for (const f of filas) {
    const v = (clave: string) => f.valores[clave] ?? "";
    const error = (motivo: string) => revision.errores.push({ fila: f.fila, motivo });

    const tipo = aTipo(v("tipo"), claveSat(f));
    const iva = aIva(v("iva"));
    const retencionIva = aRetencion(v("retencionIva"), TASAS_RETENCION_IVA);
    const retencionIsr = aRetencion(v("retencionIsr"), TASAS_RETENCION_ISR);
    const idServicio = servicios.get(claveSat(f));
    const idUnidad = unidades.get(claveUnidad(f));

    if (!tipo) {
      error("Tipo: escribe Producto o Servicio");
      continue;
    }
    if (!idServicio) {
      error(`Clave SAT: ${claveSat(f) ? `"${claveSat(f)}" no existe en el catálogo del SAT` : "Requerido"}`);
      continue;
    }
    if (!idUnidad) {
      error(`Unidad SAT: ${claveUnidad(f) ? `"${claveUnidad(f)}" no existe en el catálogo del SAT` : "Requerido"}`);
      continue;
    }
    if (!iva) {
      error("IVA: escribe 16, 8, 0, Exento o No objeto");
      continue;
    }
    if (retencionIva === undefined) {
      error("Retención IVA: usa 10.6667, 5.3333, 4, 8 o 16");
      continue;
    }
    if (retencionIsr === undefined) {
      error("Retención ISR: usa 1.25 o 10");
      continue;
    }

    const precio = aNumero(v("precio"));
    if (Number.isNaN(precio)) {
      error(v("precio") ? `Precio sin IVA: "${v("precio")}" no es un número` : "Precio sin IVA: Requerido");
      continue;
    }

    const parsed = productoFormSchema.safeParse({
      tipo,
      codigo: v("codigo"),
      descripcion: v("descripcion"),
      idServicio,
      idUnidad,
      precio,
      iva,
      retencionIva,
      retencionIsr,
    });
    if (!parsed.success) {
      error(motivoZod(parsed.error, COLUMNAS_PRODUCTOS));
      continue;
    }

    const id = identidad(parsed.data);
    if (vistos.has(id)) {
      revision.omitidos.push({ fila: f.fila, motivo: parsed.data.codigo ?? parsed.data.descripcion });
      continue;
    }
    vistos.add(id);
    nuevos.push(parsed.data);
  }

  revision.nuevos = confirmar ? await createProductos(idCliente, nuevos) : nuevos.length;
  return revision;
}
