import { getOrCreatePublicoGeneral } from "@/features/contactos-facturacion/repositories/contactos-repository";
import {
  buscarServiciosPorClave,
  buscarUnidadesPorClave,
  listFormasPago,
  listMetodosPago,
  listMonedas,
  listRegimenesFiscales,
  listUsosCfdi,
} from "@/lib/cfdi/catalogos";
import { hoyMexico } from "@/lib/cfdi/fecha";
import {
  CLAVE_VENTA_GLOBAL,
  errorPeriodoGlobal,
  partidasGlobales,
  PERIODICIDAD_BIMESTRAL,
  REGIMEN_INCORPORACION,
  REGIMEN_SIN_OBLIGACIONES,
  UNIDAD_ACTIVIDAD,
  USO_SIN_EFECTOS,
} from "@/lib/cfdi/global";
import { CLAVE_MONEDA_MXN } from "@/lib/cfdi/types";
import { getEmisorDetalle } from "../repositories/emisor-repository";
import {
  actualizarCabecera,
  createBorrador,
  getFacturaDetalle,
  reemplazarConceptos,
} from "../repositories/facturas-repository";
import type { CrearBorradorData, DatosFacturaGlobal, FacturaMutationResult } from "../types";

const DESCRIPCION_VENTA = "Venta";

/** Traduce lo capturado a un borrador; todo lo que el SAT fija (receptor, uso, método, claves) se pone aquí. */
async function prepararBorrador(
  idCliente: number,
  datos: DatosFacturaGlobal,
): Promise<{ ok: true; data: CrearBorradorData } | { ok: false; error: string }> {
  const errorPeriodo = errorPeriodoGlobal(datos.global, hoyMexico());
  if (errorPeriodo) return { ok: false, error: errorPeriodo };

  const [emisor, regimenes, usos, formas, metodos, monedas, servicios, unidades] = await Promise.all([
    getEmisorDetalle(datos.idEmpresaEmisora, idCliente),
    listRegimenesFiscales(),
    listUsosCfdi(),
    listFormasPago(),
    listMetodosPago(),
    listMonedas(),
    buscarServiciosPorClave([CLAVE_VENTA_GLOBAL]),
    buscarUnidadesPorClave([UNIDAD_ACTIVIDAD]),
  ]);
  if (!emisor) return { ok: false, error: "Selecciona una empresa emisora válida." };
  if (
    datos.global.periodicidad === PERIODICIDAD_BIMESTRAL &&
    regimenes.find((r) => r.id === emisor.idRegimen)?.clave !== REGIMEN_INCORPORACION
  ) {
    return { ok: false, error: "La periodicidad bimestral es solo para el Régimen de Incorporación Fiscal (621)." };
  }
  if (!formas.some((f) => f.id === datos.idFormaPago)) return { ok: false, error: "Selecciona la forma de pago." };

  const idRegimen = regimenes.find((r) => r.clave === REGIMEN_SIN_OBLIGACIONES)?.id;
  const idUso = usos.find((u) => u.clave === USO_SIN_EFECTOS)?.id;
  const idMetodo = metodos.find((m) => m.clave === "PUE")?.id;
  const idMoneda = monedas.find((m) => m.clave === CLAVE_MONEDA_MXN)?.id;
  const idServicio = servicios.get(CLAVE_VENTA_GLOBAL);
  const idUnidad = unidades.get(UNIDAD_ACTIVIDAD);
  if (!idRegimen || !idUso || !idMetodo || !idMoneda || !idServicio || !idUnidad) {
    return { ok: false, error: "Faltan claves del catálogo del SAT para la factura global." };
  }

  const idContactoFacturacion = await getOrCreatePublicoGeneral(idCliente, idRegimen);
  return {
    ok: true,
    data: {
      idEmpresaEmisora: emisor.id,
      idContactoFacturacion,
      idUso,
      idFormaPago: datos.idFormaPago,
      idMetodo,
      idMoneda,
      observacion: datos.observacion,
      global: datos.global,
      conceptos: partidasGlobales(datos.ventas, datos.incluyeIva).map(({ importe, ...p }) => ({
        idServicio,
        claveProdServ: CLAVE_VENTA_GLOBAL,
        idUnidad,
        claveUnidad: UNIDAD_ACTIVIDAD,
        descripcion: DESCRIPCION_VENTA,
        cantidad: 1,
        valorUnitario: importe,
        ...p,
      })),
    },
  };
}

export async function crearFacturaGlobalUseCase(
  idCliente: number,
  idUsuario: number,
  datos: DatosFacturaGlobal,
): Promise<FacturaMutationResult> {
  const preparado = await prepararBorrador(idCliente, datos);
  if (!preparado.ok) return preparado;
  return { ok: true, id: await createBorrador(idUsuario, preparado.data) };
}

export async function actualizarFacturaGlobalUseCase(
  idFactura: number,
  idCliente: number,
  datos: DatosFacturaGlobal,
): Promise<FacturaMutationResult> {
  const actual = await getFacturaDetalle(idFactura, idCliente);
  if (!actual?.esGlobal || actual.estado !== "borrador") {
    return { ok: false, error: "Esta factura ya no se puede editar." };
  }
  const preparado = await prepararBorrador(idCliente, datos);
  if (!preparado.ok) return preparado;
  await actualizarCabecera(idFactura, preparado.data);
  await reemplazarConceptos(idFactura, preparado.data.conceptos);
  return { ok: true, id: idFactura };
}
