"use client";

import {
  admiteRetencionIva,
  conIva,
  ETIQUETA_IVA,
  porcentaje,
  TASAS_RETENCION_ISR,
  TASAS_RETENCION_IVA,
  TRATAMIENTOS_IVA,
  type ImpuestosConcepto,
  type TratamientoIva,
} from "@/lib/cfdi/impuestos";

const selectClass =
  "w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink outline-none transition-all focus:border-brand-400 focus:ring-4 focus:ring-brand-400/20 disabled:opacity-60";
const labelClass = "mb-1.5 block text-sm font-semibold text-ink-soft";

const AYUDA_IVA: Record<TratamientoIva, string> = {
  "16": "Tasa general.",
  "8": "Solo si tu empresa tiene el estímulo fiscal de la región fronteriza.",
  "0": "Causa IVA a tasa 0% (alimentos, medicinas, exportación…).",
  exento: "La ley lo exenta de IVA (servicios médicos, educación…).",
  no_objeto: "La operación no causa impuestos.",
};

const USO_RETENCION_ISR: Record<number, string> = { 0.0125: "RESICO", 0.1: "honorarios y arrendamiento" };
const USO_RETENCION_IVA: Record<number, string> = {
  0.106667: "dos terceras partes",
  0.053333: "dos terceras partes del 8%",
  0.04: "autotransporte",
};

function etiquetaTasa(tasa: number, usos: Record<number, string>): string {
  return usos[tasa] ? `${porcentaje(tasa)} (${usos[tasa]})` : porcentaje(tasa);
}

/** IVA y retenciones de un concepto. Solo ofrece combinaciones que el SAT acepta. */
export function ImpuestosFields({
  valor,
  onChange,
}: {
  valor: ImpuestosConcepto;
  onChange: (impuestos: ImpuestosConcepto) => void;
}) {
  const tasasIva = TASAS_RETENCION_IVA.filter((tasa) => admiteRetencionIva(valor.iva, tasa));
  const aTasa = (v: string) => (v === "" ? null : Number(v));

  return (
    <div className="rounded-xl border border-line bg-cloud/40 p-3.5">
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="block">
          <span className={labelClass}>IVA</span>
          <select
            className={selectClass}
            value={valor.iva}
            onChange={(e) => onChange(conIva(valor, e.target.value as TratamientoIva))}
          >
            {TRATAMIENTOS_IVA.map((iva) => (
              <option key={iva} value={iva}>
                {ETIQUETA_IVA[iva]}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={labelClass}>Retención de IVA</span>
          <select
            className={selectClass}
            disabled={tasasIva.length === 0}
            value={valor.retencionIva ?? ""}
            onChange={(e) => onChange({ ...valor, retencionIva: aTasa(e.target.value) })}
          >
            <option value="">Sin retención</option>
            {tasasIva.map((tasa) => (
              <option key={tasa} value={tasa}>
                {etiquetaTasa(tasa, USO_RETENCION_IVA)}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={labelClass}>Retención de ISR</span>
          <select
            className={selectClass}
            disabled={valor.iva === "no_objeto"}
            value={valor.retencionIsr ?? ""}
            onChange={(e) => onChange({ ...valor, retencionIsr: aTasa(e.target.value) })}
          >
            <option value="">Sin retención</option>
            {TASAS_RETENCION_ISR.map((tasa) => (
              <option key={tasa} value={tasa}>
                {etiquetaTasa(tasa, USO_RETENCION_ISR)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="mt-2 text-xs text-muted">{AYUDA_IVA[valor.iva]}</p>
    </div>
  );
}
