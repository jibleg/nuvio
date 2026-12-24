import { getContactoById } from "@/features/contactos-facturacion";
import { cadenaOriginal } from "@/lib/cfdi/cadena";
import { listFormasPago, listMetodosPago, listMonedas, listRegimenesFiscales, listUsosCfdi } from "@/lib/cfdi/catalogos";
import { decryptSecret } from "@/lib/crypto/secrets";
import { ahoraCfdi, fechaCfdi } from "@/lib/cfdi/fecha";
import { errorImpuestos, impuestosCfdi, totalesFactura } from "@/lib/cfdi/impuestos";
import { esPublicoGeneral, REGIMEN_SIN_OBLIGACIONES } from "@/lib/cfdi/global";
import { leerLlavePrivada, sellar } from "@/lib/cfdi/sello";
import { datosTimbre } from "@/lib/cfdi/tfd";
import { CLAVE_MONEDA_MXN, OBJETO_IMP_NO, OBJETO_IMP_SI } from "@/lib/cfdi/types";
import type { ComprobanteCfdi, ConceptoCfdi } from "@/lib/cfdi/types";
import { conSello, construirXml, cpCfdi, SELLO_VACIO } from "@/lib/cfdi/xml";
import { credencialesFinkok, type AmbienteTimbrado } from "@/lib/finkok/credenciales";
import { timbrarConFinkok } from "@/lib/finkok/stamp";
import { getEmisorDetalle } from "../repositories/emisor-repository";
import {
  descartarXmlSellado,
  findFacturaPorFolioFiscal,
  getFacturaDetalle,
  getXmlPrevio,
  guardarXmlSellado,
  marcarTimbrada,
} from "../repositories/facturas-repository";
import { siguienteFolio } from "../repositories/folios-repository";
import { admiteCobro, type FacturaDetalle, type TimbrarResult } from "../types";
import { ERROR_SOLO_MXN } from "./validar-moneda";

/** Decimales de `ValorUnitario`: 2, o los que traiga el precio más preciso (la BD guarda hasta 4). */
function decimalesPrecio(precios: number[]): number {
  const decimales = precios.map((p) => (String(Number(p.toFixed(4))).split(".")[1] ?? "").length);
  return Math.max(2, ...decimales);
}

/**
 * La factura que acredita esta nota pudo cancelarse desde que se creó el
 * borrador, o ser de prueba cuando la empresa ya timbra en real.
 */
async function errorFacturaAcreditada(
  nota: FacturaDetalle,
  idCliente: number,
  ambiente: AmbienteTimbrado,
): Promise<string | null> {
  const referencia = nota.cfdiRelacionado ? await findFacturaPorFolioFiscal(nota.cfdiRelacionado, idCliente) : null;
  const original = referencia ? await getFacturaDetalle(referencia.id, idCliente) : null;
  if (!original) return "No se encontró la factura que acredita esta nota de crédito.";
  if (original.estado !== "timbrada" || !admiteCobro(original.estatusCancelacion)) {
    return "La factura que acredita esta nota está cancelada o en proceso de cancelación.";
  }
  if (original.ambienteTimbrado !== ambiente) {
    return ambiente === "produccion"
      ? "La factura original es de prueba: no puede acreditarse con una nota de crédito real."
      : "La factura original es real y esta empresa está en modo de prueba.";
  }
  return null;
}

/**
 * Timbra un borrador (factura o nota de crédito) con Finkok, en 3 fases (idempotente ante timeouts):
 * (1) sella y guarda el XML ANTES de llamar al PAC; (2) llama a Finkok fuera
 * de cualquier transacción; (3) si responde, guarda UUID/TFD y marca la
 * factura como timbrada. Si el paso 1 ya se hizo en un intento previo (el
 * XML sellado sigue en `xml_response` porque el paso 2 falló de forma
 * ambigua), se reutiliza tal cual — nunca se reconstruye con un folio nuevo,
 * para no arriesgar un doble timbrado.
 *
 * El ambiente lo decide la empresa EMISORA (toggle por sucursal, ver
 * `@/features/sucursales`), no el cliente — pero solo puede timbrar en
 * 'produccion' si la cuenta ya está aprobada por Nuvio (`ambienteCuenta`):
 * si una sucursal quedó en 'produccion' pero la cuenta ya no está aprobada,
 * se degrada a 'sandbox' en vez de gastar un timbre real sin autorización.
 */
export async function timbrarFacturaUseCase(
  idFactura: number,
  idCliente: number,
  ambienteCuenta: AmbienteTimbrado,
): Promise<TimbrarResult> {
  const facturaDetalle = await getFacturaDetalle(idFactura, idCliente);
  if (!facturaDetalle) return { ok: false, error: "Factura no encontrada.", puedeReintentar: false };
  if (facturaDetalle.estado !== "borrador") {
    return { ok: false, error: "Este comprobante ya fue timbrado o cancelado.", puedeReintentar: false };
  }
  if (facturaDetalle.conceptos.length === 0) {
    return { ok: false, error: "La factura no tiene conceptos.", puedeReintentar: false };
  }

  const impuestosInvalidos = facturaDetalle.conceptos.map(errorImpuestos).find(Boolean);
  if (impuestosInvalidos) return { ok: false, error: impuestosInvalidos, puedeReintentar: false };

  const emisor = await getEmisorDetalle(facturaDetalle.idEmpresaEmisora, idCliente);
  if (!emisor) return { ok: false, error: "No se pudo resolver la empresa emisora.", puedeReintentar: false };
  if (!emisor.csd) {
    return {
      ok: false,
      error: "Esta empresa no tiene un CSD cargado. Sube el certificado antes de timbrar.",
      puedeReintentar: false,
    };
  }
  const csd = emisor.csd;
  if (!emisor.codigoPostal) {
    return { ok: false, error: "Falta el código postal de la empresa emisora.", puedeReintentar: false };
  }
  const cpEmisor = emisor.codigoPostal;
  const ambiente: AmbienteTimbrado =
    emisor.ambienteTimbrado === "produccion" && ambienteCuenta === "produccion" ? "produccion" : "sandbox";

  const receptor = await getContactoById(facturaDetalle.idContactoFacturacion, idCliente);
  if (!receptor) return { ok: false, error: "No se pudo resolver el cliente receptor.", puedeReintentar: false };
  if (facturaDetalle.tipo === "egreso") {
    const error = await errorFacturaAcreditada(facturaDetalle, idCliente, ambiente);
    if (error) return { ok: false, error, puedeReintentar: false };
  }
  // El SAT fija los datos fiscales del público en general: su domicilio es el lugar de expedición.
  const aPublicoGeneral = esPublicoGeneral(receptor);
  if (!receptor.idRegimen) {
    return { ok: false, error: "El cliente receptor no tiene régimen fiscal capturado.", puedeReintentar: false };
  }
  const cpReceptor = aPublicoGeneral ? cpEmisor : receptor.codigoPostal;
  if (!cpReceptor) {
    return { ok: false, error: "El cliente receptor no tiene código postal capturado.", puedeReintentar: false };
  }
  const idRegimenReceptor = receptor.idRegimen;

  const [regimenes, usos, formasPago, metodosPago, monedas] = await Promise.all([
    listRegimenesFiscales(),
    listUsosCfdi(),
    listFormasPago(),
    listMetodosPago(),
    listMonedas(),
  ]);
  const clave = (lista: { id: number; clave: string }[], id: number) => lista.find((x) => x.id === id)?.clave;
  const claveRegimenEmisor = clave(regimenes, emisor.idRegimen);
  const claveRegimenReceptor = aPublicoGeneral ? REGIMEN_SIN_OBLIGACIONES : clave(regimenes, idRegimenReceptor);
  const claveUso = clave(usos, facturaDetalle.idUso);
  const claveFormaPago = clave(formasPago, facturaDetalle.idFormaPago);
  const claveMetodoPago = clave(metodosPago, facturaDetalle.idMetodo);
  const claveMoneda = clave(monedas, facturaDetalle.idMoneda);
  if (!claveRegimenEmisor || !claveRegimenReceptor || !claveUso || !claveFormaPago || !claveMetodoPago || !claveMoneda) {
    return {
      ok: false,
      error: "Faltan catálogos por resolver (régimen, uso, forma o método de pago, moneda).",
      puedeReintentar: false,
    };
  }

  if (claveMoneda !== CLAVE_MONEDA_MXN) return { ok: false, error: ERROR_SOLO_MXN, puedeReintentar: false };

  const conceptosCfdi: ConceptoCfdi[] = facturaDetalle.conceptos.map((c) => ({
    claveProdServ: c.claveProdServ,
    noIdentificacion: c.identificacion ?? "",
    cantidad: c.cantidad,
    claveUnidad: c.claveUnidad,
    // La factura global no admite el atributo `Unidad`.
    unidad: facturaDetalle.esGlobal ? "" : c.claveUnidad,
    descripcion: c.descripcion,
    valorUnitario: c.valorUnitario,
    importe: c.importe,
    objetoImp: c.iva === "no_objeto" ? OBJETO_IMP_NO : OBJETO_IMP_SI,
    ...impuestosCfdi(c.importe, c),
  }));

  let xmlSellado = await getXmlPrevio(idFactura);
  let folioUsado: number;

  if (xmlSellado && !xmlSellado.includes(SELLO_VACIO)) {
    const folioTexto = /\sFolio="(\d+)"/.exec(xmlSellado)?.[1];
    folioUsado = folioTexto ? Number(folioTexto) : await siguienteFolio(emisor.id);
  } else {
    folioUsado = await siguienteFolio(emisor.id);
    const { fecha, hora } = ahoraCfdi();

    const comprobante: ComprobanteCfdi = {
      serie: emisor.serie ?? "",
      folio: String(folioUsado),
      fecha: fechaCfdi({ fecha, hora }),
      formaPago: claveFormaPago,
      condicionesDePago: "",
      metodoPago: claveMetodoPago,
      moneda: claveMoneda,
      tipoDeComprobante: facturaDetalle.tipo === "egreso" ? "E" : "I",
      lugarExpedicion: cpCfdi(cpEmisor),
      informacionGlobal: facturaDetalle.global,
      cfdiRelacionados:
        facturaDetalle.cfdiRelacionado && facturaDetalle.tipoRelacion
          ? { tipoRelacion: facturaDetalle.tipoRelacion, uuids: [facturaDetalle.cfdiRelacionado] }
          : null,
      emisor: { rfc: emisor.rfc, nombre: emisor.razonSocial, regimenFiscal: claveRegimenEmisor },
      receptor: {
        rfc: receptor.rfc,
        nombre: receptor.razonSocial,
        domicilioFiscalReceptor: cpCfdi(cpReceptor),
        regimenFiscalReceptor: claveRegimenReceptor,
        usoCfdi: claveUso,
      },
      conceptos: conceptosCfdi,
      decimales: decimalesPrecio(conceptosCfdi.map((c) => c.valorUnitario)),
    };

    const xmlSinSello = construirXml(comprobante, csd.numeroCertificado, csd.cer.toString("base64"));
    const cadena = await cadenaOriginal(xmlSinSello);

    const password = decryptSecret(csd.passwordEnc);
    if (!password) {
      return {
        ok: false,
        error: "No se pudo descifrar la contraseña del CSD. Vuelve a subir el certificado.",
        puedeReintentar: false,
      };
    }

    let llave;
    try {
      llave = leerLlavePrivada(csd.key, password);
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "No se pudo leer la llave privada del CSD.",
        puedeReintentar: false,
      };
    }

    const sello = sellar(cadena, llave);
    xmlSellado = conSello(xmlSinSello, sello);
    await guardarXmlSellado(idFactura, xmlSellado);
  }

  const resultado = await timbrarConFinkok(xmlSellado, credencialesFinkok(ambiente));
  if (!resultado.ok) {
    // Una factura rechazada se corrige editándola, y al guardar se descarta su
    // XML. Una nota de crédito no se edita: sin esto, reintentar tras corregir
    // los datos del cliente reenviaría el mismo XML rechazado.
    if (resultado.rechazoCierto && facturaDetalle.tipo === "egreso") await descartarXmlSellado(idFactura);
    return { ok: false, error: resultado.mensaje, puedeReintentar: !resultado.rechazoCierto };
  }

  const datos = datosTimbre(resultado.xml);
  await marcarTimbrada(idFactura, {
    xmlFinal: resultado.xml,
    uuid: resultado.uuid,
    fechaTimbrado: resultado.fecha,
    cadenaOriginal: resultado.cadenaOriginalTimbre ?? datos.cadenaOriginal,
    ambiente,
    serie: emisor.serie,
    folio: folioUsado,
    emisorNombre: emisor.razonSocial,
    emisorRfc: emisor.rfc,
    idRegimenEmisor: emisor.idRegimen,
    receptorNombre: receptor.razonSocial,
    receptorRfc: receptor.rfc,
    idRegimen: idRegimenReceptor,
    codigoPostalReceptor: cpReceptor,
    cpExpedicion: cpEmisor,
    importe: datos.total ?? totalesFactura(facturaDetalle.conceptos).total,
  });

  return { ok: true };
}
