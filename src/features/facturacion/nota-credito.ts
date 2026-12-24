import { alCentavo, repartirMonto } from "@/lib/cfdi/importes";
import type { ConceptoInput, ContenidoNota } from "./types";

/** "Servicios de facturación" con unidad ACT: las claves del SAT para descuentos y bonificaciones. */
export const CLAVE_DESCUENTO = "84111506";

type ConceptoOriginal = ConceptoInput & { importe: number };
/** Lo propio de cada renglón; las claves de un descuento las pone el servidor. */
export type PartidaNota = Omit<ConceptoInput, ClavesConcepto | "cantidad" | "valorUnitario"> &
  Partial<Pick<ConceptoInput, ClavesConcepto | "cantidad" | "valorUnitario">> & { importe: number };
type ClavesConcepto = "idServicio" | "claveProdServ" | "idUnidad" | "claveUnidad";

/**
 * Los renglones de una nota de crédito a partir de los de su factura. Puro:
 * el formulario lo usa para el resumen y el servidor para crear el borrador.
 */
export function partidasNota(
  originales: ConceptoOriginal[],
  contenido: ContenidoNota,
): PartidaNota[] | { error: string } {
  if (contenido.modo === "monto") {
    const monto = alCentavo(contenido.monto);
    if (!(monto > 0)) return { error: "Captura el monto a acreditar." };
    const partidas = repartirMonto(originales, monto);
    if (partidas.length === 0) return { error: "El monto es demasiado pequeño para repartirlo." };
    return partidas.map((p) => ({ ...p, descripcion: contenido.concepto }));
  }

  const partidas: PartidaNota[] = [];
  for (const { indice, cantidad } of contenido.partidas) {
    const original = originales[indice];
    if (!original) return { error: "Uno de los conceptos ya no está en la factura." };
    if (cantidad > original.cantidad) {
      return { error: `"${original.descripcion}" solo tiene ${original.cantidad} en la factura.` };
    }
    partidas.push({ ...original, cantidad, importe: cantidad * original.valorUnitario });
  }
  return partidas.length > 0 ? partidas : { error: "Elige al menos un concepto." };
}
