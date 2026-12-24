/**
 * Reglas del SAT para la factura global (ventas al público en general). Módulo
 * puro: lo usan el formulario, el esquema de validación, el PDF y el timbrado.
 */

import { TRATAMIENTOS_IVA, type ImpuestosConcepto, type TratamientoIva } from "./impuestos";
import { ajustarAlTotal, alCentavo, baseDeTotal } from "./importes";
import type { InformacionGlobalCfdi } from "./types";

/** ¿Es el receptor de las facturas globales? Con esos datos el SAT exige el nodo `InformacionGlobal`. */
export function esPublicoGeneral(receptor: { rfc: string; razonSocial: string }): boolean {
  return receptor.rfc === RFC_PUBLICO_GENERAL && receptor.razonSocial.trim().toUpperCase() === NOMBRE_PUBLICO_GENERAL;
}

/** Receptor obligatorio; su domicilio es el lugar de expedición. */
export const RFC_PUBLICO_GENERAL = "XAXX010101000";
export const NOMBRE_PUBLICO_GENERAL = "PUBLICO EN GENERAL";
export const REGIMEN_SIN_OBLIGACIONES = "616";
export const USO_SIN_EFECTOS = "S01";
export const CLAVE_VENTA_GLOBAL = "01010101";
export const UNIDAD_ACTIVIDAD = "ACT";
/** La periodicidad bimestral es exclusiva del Régimen de Incorporación Fiscal. */
export const REGIMEN_INCORPORACION = "621";

export const PERIODICIDADES = [
  { clave: "01", nombre: "Diaria" },
  { clave: "02", nombre: "Semanal" },
  { clave: "03", nombre: "Quincenal" },
  { clave: "04", nombre: "Mensual" },
  { clave: "05", nombre: "Bimestral" },
] as const;
export const PERIODICIDAD_BIMESTRAL = "05";

const MESES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
].map((nombre, i) => ({ clave: String(i + 1).padStart(2, "0"), nombre }));

const BIMESTRES = ["Enero-Febrero", "Marzo-Abril", "Mayo-Junio", "Julio-Agosto", "Septiembre-Octubre", "Noviembre-Diciembre"].map(
  (nombre, i) => ({ clave: String(13 + i), nombre }),
);

/** Meses que admite cada periodicidad: 01–12, o 13–18 si es bimestral. */
export function mesesDe(periodicidad: string): { clave: string; nombre: string }[] {
  return periodicidad === PERIODICIDAD_BIMESTRAL ? BIMESTRES : MESES;
}

/** Motivo por el que el SAT rechazaría el periodo, o `null`. `hoy` = `AAAA-MM-DD` en México. */
export function errorPeriodoGlobal({ periodicidad, meses, anio }: InformacionGlobalCfdi, hoy: string): string | null {
  if (!PERIODICIDADES.some((p) => p.clave === periodicidad)) return "Selecciona la periodicidad.";
  if (!mesesDe(periodicidad).some((m) => m.clave === meses)) return "Selecciona el mes que ampara la factura.";
  const anioActual = Number(hoy.slice(0, 4));
  if (anio !== anioActual && anio !== anioActual - 1) return "El año solo puede ser el actual o el anterior.";
  const mesInicial = periodicidad === PERIODICIDAD_BIMESTRAL ? (Number(meses) - 13) * 2 + 1 : Number(meses);
  if (anio === anioActual && mesInicial > Number(hoy.slice(5, 7))) return "El periodo no puede ser futuro.";
  return null;
}

/** "Mensual · Diciembre 2026". */
export function describirPeriodoGlobal({ periodicidad, meses, anio }: InformacionGlobalCfdi): string {
  const nombre = PERIODICIDADES.find((p) => p.clave === periodicidad)?.nombre ?? periodicidad;
  const mes = mesesDe(periodicidad).find((m) => m.clave === meses)?.nombre ?? meses;
  return `${nombre} · ${mes} ${anio}`;
}

/** Una venta (o el corte de varias) tal como se captura. */
export type VentaGlobal = { folio: string; importe: number; iva: TratamientoIva };
export type PartidaGlobal = ImpuestosConcepto & { identificacion: string; importe: number };

/**
 * Las ventas como partidas del CFDI. Con `incluyeIva`, el total del comprobante
 * cuadra al centavo con la suma de lo capturado.
 */
export function partidasGlobales(ventas: VentaGlobal[], incluyeIva: boolean): PartidaGlobal[] {
  const partidas = ventas.map(({ folio, importe, iva }) => {
    const impuestos = { iva, retencionIva: null, retencionIsr: null };
    return { ...impuestos, identificacion: folio, importe: incluyeIva ? baseDeTotal(importe, impuestos) : importe };
  });
  if (!incluyeIva) return partidas;
  return ajustarAlTotal(partidas, alCentavo(ventas.reduce((acc, v) => acc + v.importe, 0)));
}

/**
 * Filas pegadas desde Excel: folio, importe y (opcional) IVA, separados por
 * tabulador. Devuelve `null` si no es una tabla, para que el pegado normal siga.
 */
export function ventasPegadas(texto: string): { folio: string; importe: string; iva: TratamientoIva }[] | null {
  if (!texto.includes("\t")) return null;
  return texto
    .split(/\r?\n/)
    .map((linea) => linea.split("\t").map((c) => c.trim()))
    .filter(([folio, importe]) => folio && /\d/.test(importe ?? ""))
    .map(([folio, importe, iva]) => {
      const texto = (iva ?? "").replace("%", "").trim().toLowerCase().replace(" ", "_");
      // Excel guarda 16% como 0.16.
      const clave = Number(texto) > 0 && Number(texto) < 1 ? String(Math.round(Number(texto) * 100)) : texto;
      return {
        folio: folio.slice(0, LARGO_FOLIO_VENTA),
        importe: importe.replace(/[$,\s]/g, ""),
        iva: TRATAMIENTOS_IVA.find((t) => t === clave) ?? "16",
      };
    });
}

/** Lo que cabe en `cfdi.concepto.identificacion_concepto`. */
export const LARGO_FOLIO_VENTA = 20;
