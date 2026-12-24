/**
 * De un importe con impuestos incluidos a conceptos de CFDI.
 *
 * Las notas de crédito por monto y las ventas de una factura global se capturan
 * como las ve el cliente (con IVA), pero el CFDI declara la base. Módulo puro:
 * lo usan igual el formulario y el servidor.
 */

import { totalesFactura, type ImpuestosConcepto } from "./impuestos";
import { DEC_IMPORTE_CONCEPTO, numero } from "./xml";

type Partida = ImpuestosConcepto & { importe: number };

const UN_CENTAVO = 0.01;
/** Paso mínimo de una base: la última posición decimal con la que se guarda. */
const PASO = 10 ** -DEC_IMPORTE_CONCEPTO;
/** Un centavo hacia cada lado: cruza al menos un redondeo de cada importe. */
const PASOS_BASE = 120;
/** Con varios tratamientos de impuestos, mover solo la mayor a veces brinca el centavo buscado. */
const MAX_PARTIDAS_A_MOVER = 6;

export const alCentavo = (valor: number) => Number(numero(valor, 2));
const aBase = (valor: number) => Number(numero(valor, DEC_IMPORTE_CONCEPTO));

/** Total que causa un peso de base con estos impuestos (1.16 con IVA 16% y sin retenciones). */
function factorTotal(impuestos: ImpuestosConcepto): number {
  const tasaIva = impuestos.iva === "16" ? 0.16 : impuestos.iva === "8" ? 0.08 : 0;
  return 1 + tasaIva - (impuestos.retencionIva ?? 0) - (impuestos.retencionIsr ?? 0);
}

/** Base antes de impuestos de un importe que ya los incluye. */
export function baseDeTotal(total: number, impuestos: ImpuestosConcepto): number {
  return aBase(total / factorTotal(impuestos));
}

/** Importe con impuestos, al centavo, de una base. */
export function totalDeBase(base: number, impuestos: ImpuestosConcepto): number {
  return alCentavo(base * factorTotal(impuestos));
}

/**
 * Mueve una partida lo mínimo (diezmilésimas) para que el total del comprobante
 * sea exactamente `objetivo`: subtotal e impuestos se redondean por separado y
 * la suma puede quedar un centavo arriba o abajo de lo capturado. Empieza por la
 * más grande y prueba con las siguientes si esa no basta. Si ese total exacto no
 * existe, se queda un centavo abajo, nunca arriba.
 */
export function ajustarAlTotal<T extends Partida>(partidas: T[], objetivo: number): T[] {
  if (partidas.length === 0 || totalesFactura(partidas).total === objetivo) return partidas;
  const deMayorAMenor = partidas
    .map((_, i) => i)
    .sort((a, b) => partidas[b].importe - partidas[a].importe)
    .slice(0, MAX_PARTIDAS_A_MOVER);
  for (const meta of [objetivo, alCentavo(objetivo - UN_CENTAVO)]) {
    for (const indice of deMayorAMenor) {
      const ajustada = moverPartida(partidas, indice, meta);
      if (ajustada) return ajustada;
    }
  }
  return partidas;
}

function moverPartida<T extends Partida>(partidas: T[], indice: number, meta: number): T[] | null {
  const pasos = PASOS_BASE + partidas.length;
  for (let paso = 0; paso <= pasos; paso++) {
    for (const signo of [1, -1]) {
      const importe = aBase(partidas[indice].importe + signo * paso * PASO);
      if (importe <= 0) continue;
      const candidata = partidas.map((p, i) => (i === indice ? { ...p, importe } : p));
      if (totalesFactura(candidata).total === meta) return candidata;
    }
  }
  return null;
}

/**
 * Reparte un monto con impuestos entre los tratamientos fiscales de una
 * factura, en proporción a lo que cada uno pesa en su total: un descuento sobre
 * una factura con conceptos al 16% y exentos se acredita en la misma mezcla.
 */
export function repartirMonto(partidas: Partida[], monto: number): Partida[] {
  const grupos = new Map<string, Partida[]>();
  for (const p of partidas) {
    const clave = `${p.iva}|${p.retencionIva}|${p.retencionIsr}`;
    grupos.set(clave, [...(grupos.get(clave) ?? []), p]);
  }
  const conTotal = [...grupos.values()].map((g) => ({ impuestos: g[0], total: totalesFactura(g).total }));
  const suma = conTotal.reduce((acc, g) => acc + g.total, 0);
  if (suma <= 0) return [];

  let porRepartir = monto;
  const repartidas = conTotal.map(({ impuestos, total }, i) => {
    const parte = i === conTotal.length - 1 ? alCentavo(porRepartir) : alCentavo((monto * total) / suma);
    porRepartir -= parte;
    const { iva, retencionIva, retencionIsr } = impuestos;
    return { iva, retencionIva, retencionIsr, importe: baseDeTotal(parte, impuestos) };
  });
  return ajustarAlTotal(
    repartidas.filter((p) => p.importe > 0),
    monto,
  );
}
