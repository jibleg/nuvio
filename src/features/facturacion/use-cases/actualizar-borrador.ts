import { getContactoById } from "@/features/contactos-facturacion";
import { getEmisorDetalle } from "../repositories/emisor-repository";
import { actualizarCabecera, esBorradorDelCliente, reemplazarConceptos } from "../repositories/facturas-repository";
import type { CrearBorradorData, FacturaMutationResult } from "../types";
import { ERROR_SOLO_MXN, esMonedaMxn } from "./validar-moneda";

export async function actualizarBorradorUseCase(
  idFactura: number,
  idCliente: number,
  data: CrearBorradorData,
): Promise<FacturaMutationResult> {
  const esBorrador = await esBorradorDelCliente(idFactura, idCliente);
  if (!esBorrador) return { ok: false, error: "Esta factura ya no se puede editar." };

  const emisor = await getEmisorDetalle(data.idEmpresaEmisora, idCliente);
  if (!emisor) return { ok: false, error: "Selecciona una empresa emisora válida." };

  const receptor = await getContactoById(data.idContactoFacturacion, idCliente);
  if (!receptor || receptor.tipo !== "cliente") {
    return { ok: false, error: "Selecciona un cliente válido como receptor." };
  }
  if (!receptor.activo) return { ok: false, error: "El cliente seleccionado está inactivo." };

  if (data.conceptos.length === 0) return { ok: false, error: "Agrega al menos un concepto." };
  if (!(await esMonedaMxn(data.idMoneda))) return { ok: false, error: ERROR_SOLO_MXN };

  await actualizarCabecera(idFactura, data);
  await reemplazarConceptos(idFactura, data.conceptos);
  return { ok: true, id: idFactura };
}
