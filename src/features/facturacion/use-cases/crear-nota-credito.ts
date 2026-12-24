import { getContactoById } from "@/features/contactos-facturacion";
import {
  buscarServiciosPorClave,
  buscarUnidadesPorClave,
  getUsoEgreso,
  listFormasPago,
  listMetodosPago,
} from "@/lib/cfdi/catalogos";
import { UNIDAD_ACTIVIDAD } from "@/lib/cfdi/global";
import { totalesFactura } from "@/lib/cfdi/impuestos";
import { getFacturaDetalle } from "../repositories/facturas-repository";
import { crearNotaCredito } from "../repositories/notas-credito-repository";
import { CLAVE_DESCUENTO, partidasNota } from "../nota-credito";
import { admiteCobro, type DatosNotaCredito, type FacturaMutationResult } from "../types";

const formatoMoneda = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

/**
 * Crea el borrador de una nota de crédito (CFDI de egreso) sobre una factura
 * vigente. Hereda emisor, receptor, moneda e impuestos de la original: el SAT
 * espera que el egreso revierta exactamente lo que causó el ingreso.
 */
export async function crearNotaCreditoUseCase(
  idCliente: number,
  idUsuario: number,
  datos: DatosNotaCredito,
): Promise<FacturaMutationResult> {
  const original = await getFacturaDetalle(datos.idFactura, idCliente);
  if (!original || original.tipo !== "ingreso") return { ok: false, error: "Factura no encontrada." };
  if (original.estado !== "timbrada" || !original.folioFiscal || !admiteCobro(original.estatusCancelacion)) {
    return {
      ok: false,
      error: "Solo se puede acreditar una factura timbrada y vigente, sin una cancelación por resolver.",
    };
  }

  const receptor = await getContactoById(original.idContactoFacturacion, idCliente);
  if (!receptor?.idRegimen) return { ok: false, error: "El cliente no tiene régimen fiscal capturado." };

  const partidas = partidasNota(original.conceptos, datos.contenido);
  if ("error" in partidas) return { ok: false, error: partidas.error };
  const { total } = totalesFactura(partidas);
  if (total <= 0) return { ok: false, error: "El total de la nota de crédito debe ser mayor a cero." };

  const [servicios, unidades, idUso, formasPago, metodos] = await Promise.all([
    buscarServiciosPorClave([CLAVE_DESCUENTO]),
    buscarUnidadesPorClave([UNIDAD_ACTIVIDAD]),
    getUsoEgreso(receptor.idRegimen),
    listFormasPago(),
    listMetodosPago(),
  ]);
  const idServicio = servicios.get(CLAVE_DESCUENTO);
  const idUnidad = unidades.get(UNIDAD_ACTIVIDAD);
  const idMetodo = metodos.find((m) => m.clave === "PUE")?.id;
  if (!idServicio || !idUnidad || !idUso || !idMetodo) {
    return { ok: false, error: "Faltan claves del catálogo del SAT para la nota de crédito." };
  }
  if (!formasPago.some((f) => f.id === datos.idFormaPago)) {
    return { ok: false, error: "Selecciona la forma de pago." };
  }

  const conceptos = partidas.map(({ importe, ...p }) => ({
    idServicio,
    claveProdServ: CLAVE_DESCUENTO,
    idUnidad,
    claveUnidad: UNIDAD_ACTIVIDAD,
    cantidad: 1,
    valorUnitario: importe,
    ...p,
  }));

  const resultado = await crearNotaCredito(
    idUsuario,
    original.id,
    {
      idEmpresaEmisora: original.idEmpresaEmisora,
      idContactoFacturacion: original.idContactoFacturacion,
      idUso,
      idFormaPago: datos.idFormaPago,
      idMetodo,
      idMoneda: original.idMoneda,
      observacion: datos.observacion,
      conceptos,
      cfdiRelacionado: original.folioFiscal,
      tipoRelacion: datos.tipoRelacion,
    },
    total,
  );
  if ("disponible" in resultado) {
    const { disponible } = resultado;
    return {
      ok: false,
      error:
        disponible > 0
          ? `La nota (${formatoMoneda.format(total)}) supera lo que queda por acreditar de la factura: ${formatoMoneda.format(disponible)}.`
          : "Esta factura ya está acreditada por completo.",
    };
  }
  return { ok: true, id: resultado.id };
}
