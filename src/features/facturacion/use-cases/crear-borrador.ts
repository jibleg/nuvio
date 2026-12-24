import { getContactoById } from "@/features/contactos-facturacion";
import { esPublicoGeneral } from "@/lib/cfdi/global";
import { getEmisorDetalle } from "../repositories/emisor-repository";
import { createBorrador } from "../repositories/facturas-repository";
import type { CrearBorradorData, FacturaMutationResult } from "../types";
import { ERROR_SOLO_MXN, esMonedaMxn } from "./validar-moneda";

/** Con ese receptor el SAT exige el periodo que ampara, que solo se captura en la factura global. */
export const ERROR_PUBLICO_GENERAL = "Para facturar al público en general usa Factura global.";

export async function crearBorradorUseCase(
  idCliente: number,
  idUsuario: number,
  data: CrearBorradorData,
): Promise<FacturaMutationResult> {
  const emisor = await getEmisorDetalle(data.idEmpresaEmisora, idCliente);
  if (!emisor) return { ok: false, error: "Selecciona una empresa emisora válida." };

  const receptor = await getContactoById(data.idContactoFacturacion, idCliente);
  if (!receptor || receptor.tipo !== "cliente") {
    return { ok: false, error: "Selecciona un cliente válido como receptor." };
  }
  if (esPublicoGeneral(receptor)) return { ok: false, error: ERROR_PUBLICO_GENERAL };
  if (!receptor.activo) return { ok: false, error: "El cliente seleccionado está inactivo." };

  if (data.conceptos.length === 0) return { ok: false, error: "Agrega al menos un concepto." };
  if (!(await esMonedaMxn(data.idMoneda))) return { ok: false, error: ERROR_SOLO_MXN };

  const id = await createBorrador(idUsuario, data);
  return { ok: true, id };
}
