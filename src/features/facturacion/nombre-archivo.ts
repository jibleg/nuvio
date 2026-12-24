import type { FacturaDetalle } from "./types";

/** Nombre (sin extensión) con el que se descargan y adjuntan el PDF y el XML. */
export function nombreArchivoCfdi(f: Pick<FacturaDetalle, "id" | "tipo" | "estado" | "folioFiscal">): string {
  const documento = f.tipo === "egreso" ? "nota-credito" : "factura";
  return f.estado === "borrador" ? `borrador-${documento}-${f.id}` : `${documento}-${f.folioFiscal ?? f.id}`;
}
