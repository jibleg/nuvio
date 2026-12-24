/**
 * Impuestos de un concepto: qué se puede elegir y cuánto resulta.
 *
 * Única fuente del cálculo. La usan el formulario, el borrador en BD, el PDF y
 * el XML, para que lo que se ve antes de timbrar sea exactamente lo que se
 * timbra. Módulo puro: se importa también desde componentes de cliente.
 */

import {
  FACTOR_EXENTO,
  FACTOR_TASA,
  IMPUESTO_ISR,
  IMPUESTO_IVA,
  type RetencionCfdi,
  type TrasladoCfdi,
} from "./types";
import { DEC_IMPORTE_CONCEPTO, numero, resumenImpuestos } from "./xml";

export const TRATAMIENTOS_IVA = ["16", "8", "0", "exento", "no_objeto"] as const;
export type TratamientoIva = (typeof TRATAMIENTOS_IVA)[number];

/**
 * Retenciones habituales, como factor. Son valores del catálogo
 * `c_TasaOCuota`: las dos terceras partes del IVA van con seis decimales
 * (10.6667% del 16% y 5.3333% del 8%), que es como las acepta el SAT.
 */
export const TASAS_RETENCION_IVA = [0.106667, 0.053333, 0.04, 0.08, 0.16] as const;
export const TASAS_RETENCION_ISR = [0.0125, 0.1] as const;

export type ImpuestosConcepto = {
  iva: TratamientoIva;
  /** Factor (0.106667 = 10.6667%); `null` = no se retiene. */
  retencionIva: number | null;
  retencionIsr: number | null;
};

export const IMPUESTOS_POR_DEFECTO: ImpuestosConcepto = { iva: "16", retencionIva: null, retencionIsr: null };

export const ETIQUETA_IVA: Record<TratamientoIva, string> = {
  "16": "16%",
  "8": "8%",
  "0": "0%",
  exento: "Exento",
  no_objeto: "No objeto",
};

const TASA_IVA: Record<TratamientoIva, number | null> = { "16": 0.16, "8": 0.08, "0": 0, exento: null, no_objeto: null };

/** El tratamiento que corresponde a un traslado de IVA ya guardado o declarado. */
export function tratamientoDeTasa(tasa: number | null): TratamientoIva {
  if (tasa === null) return "exento";
  return tasa === 0 ? "0" : tasa === 0.08 ? "8" : "16";
}

/** 0.106667 → "10.6667%", 0.0125 → "1.25%". */
export function porcentaje(tasa: number): string {
  return `${Number((tasa * 100).toFixed(4))}%`;
}

/** "Ret. IVA 10.6667% · Ret. ISR 1.25%", o vacío si no hay retenciones. */
export function describirRetenciones({ retencionIva, retencionIsr }: ImpuestosConcepto): string {
  return [
    retencionIva !== null && `Ret. IVA ${porcentaje(retencionIva)}`,
    retencionIsr !== null && `Ret. ISR ${porcentaje(retencionIsr)}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** ¿Con este IVA cabe retener esta tasa? Solo se retiene un IVA que se trasladó, y nunca más de lo trasladado. */
export function admiteRetencionIva(iva: TratamientoIva, tasa: number): boolean {
  return (TASA_IVA[iva] ?? 0) >= tasa;
}

/** Combinación inválida ante el SAT, o `null` si está bien. */
export function errorImpuestos({ iva, retencionIva, retencionIsr }: ImpuestosConcepto): string | null {
  if (iva === "no_objeto" && (retencionIva !== null || retencionIsr !== null)) {
    return "Un concepto que no es objeto de impuesto no puede llevar retenciones.";
  }
  if (retencionIva !== null && !admiteRetencionIva(iva, retencionIva)) {
    return "La retención de IVA no puede ser mayor que el IVA trasladado.";
  }
  return null;
}

/** Al cambiar el IVA, quita las retenciones que ya no proceden. */
export function conIva(actual: ImpuestosConcepto, iva: TratamientoIva): ImpuestosConcepto {
  return {
    iva,
    retencionIva:
      actual.retencionIva !== null && admiteRetencionIva(iva, actual.retencionIva) ? actual.retencionIva : null,
    retencionIsr: iva === "no_objeto" ? null : actual.retencionIsr,
  };
}

/**
 * Los nodos de impuestos del concepto. El importe va a 4 decimales, la
 * precisión con la que se escribe en el XML: a centavos se saldría de la
 * tolerancia de ±0.0001 contra Base × Tasa que valida el SAT.
 */
export function impuestosCfdi(
  importe: number,
  { iva, retencionIva, retencionIsr }: ImpuestosConcepto,
): { traslado: TrasladoCfdi | null; retenciones: RetencionCfdi[] } {
  if (iva === "no_objeto") return { traslado: null, retenciones: [] };
  const base = Number(numero(importe, DEC_IMPORTE_CONCEPTO));
  const aplicar = (tasa: number) => Number(numero(base * tasa, DEC_IMPORTE_CONCEPTO));
  const tasa = TASA_IVA[iva];

  const retenciones: RetencionCfdi[] = [];
  // ISR antes que IVA: el orden de las claves del SAT (001, 002).
  for (const [impuesto, tasaRetenida] of [
    [IMPUESTO_ISR, retencionIsr],
    [IMPUESTO_IVA, retencionIva],
  ] as const) {
    if (tasaRetenida === null) continue;
    retenciones.push({
      base,
      impuesto,
      tipoFactor: FACTOR_TASA,
      tasaOCuota: tasaRetenida,
      importe: aplicar(tasaRetenida),
    });
  }

  return {
    traslado: {
      base,
      impuesto: IMPUESTO_IVA,
      tipoFactor: tasa === null ? FACTOR_EXENTO : FACTOR_TASA,
      tasaOCuota: tasa,
      importe: tasa === null ? null : aplicar(tasa),
    },
    retenciones,
  };
}

export type TotalesFactura = {
  subtotal: number;
  /** Una línea por tratamiento de IVA presente, en el orden de `TRATAMIENTOS_IVA`. */
  traslados: { iva: TratamientoIva; base: number; importe: number }[];
  retencionIsr: number;
  retencionIva: number;
  total: number;
};

/** Desglose de una factura al centavo, idéntico al que declara su XML. */
export function totalesFactura(conceptos: (ImpuestosConcepto & { importe: number })[]): TotalesFactura {
  const r = resumenImpuestos(conceptos.map((c) => ({ importe: c.importe, ...impuestosCfdi(c.importe, c) })));
  const retenido = (impuesto: string) => r.retenciones.find((x) => x.impuesto === impuesto)?.importe ?? 0;
  return {
    subtotal: r.subTotal,
    traslados: r.traslados
      .map((t) => ({ iva: tratamientoDeTasa(t.tasaOCuota), base: t.base, importe: t.importe ?? 0 }))
      .sort((a, b) => TRATAMIENTOS_IVA.indexOf(a.iva) - TRATAMIENTOS_IVA.indexOf(b.iva)),
    retencionIsr: retenido(IMPUESTO_ISR),
    retencionIva: retenido(IMPUESTO_IVA),
    total: r.total,
  };
}
