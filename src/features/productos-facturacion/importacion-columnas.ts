import type { ColumnaImportacion } from "@/lib/importacion";

export const COLUMNAS_PRODUCTOS: ColumnaImportacion[] = [
  { clave: "tipo", titulo: "Tipo", ayuda: "Producto o Servicio. Vacío: se deduce de la clave SAT.", ejemplo: "Servicio" },
  { clave: "codigo", titulo: "Código", ayuda: "Tu código interno o SKU, sin espacios (máximo 20).", ejemplo: "SKU-001" },
  { clave: "descripcion", titulo: "Descripción", requerida: true, ayuda: "Lo que verá tu cliente en la factura.", ejemplo: "Mantenimiento mensual" },
  { clave: "claveSat", titulo: "Clave SAT", requerida: true, ayuda: "Clave de producto o servicio del SAT, 8 dígitos.", ejemplo: "81111500" },
  { clave: "unidadSat", titulo: "Unidad SAT", requerida: true, ayuda: "Clave de unidad del SAT.", ejemplo: "E48" },
  { clave: "precio", titulo: "Precio sin IVA", requerida: true, ayuda: "Precio unitario en pesos, antes de impuestos.", ejemplo: "1500.00" },
  { clave: "iva", titulo: "IVA", ayuda: "16, 8, 0, Exento o No objeto. Vacío: 16.", ejemplo: "16" },
  { clave: "retencionIva", titulo: "Retención IVA", ayuda: "Porcentaje: 10.6667, 5.3333, 4, 8 o 16. Vacío: sin retención.", ejemplo: "10.6667" },
  { clave: "retencionIsr", titulo: "Retención ISR", ayuda: "Porcentaje: 1.25 o 10. Vacío: sin retención.", ejemplo: "1.25" },
];
