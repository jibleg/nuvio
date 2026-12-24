import { getDatosCobro, getSucursalDetalle, listSucursales } from "./repositories/sucursales-repository";
import type { DatosCobro, SucursalDetalle, SucursalListItem } from "./types";

export function getSucursalesList(idCliente: number): Promise<SucursalListItem[]> {
  return listSucursales(idCliente);
}

export function getSucursalById(id: number, idCliente: number): Promise<SucursalDetalle | null> {
  return getSucursalDetalle(id, idCliente);
}

export function getDatosCobroEmpresa(id: number, idCliente: number): Promise<DatosCobro | null> {
  return getDatosCobro(id, idCliente);
}
