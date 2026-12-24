import { getDatosCobroEmpresa } from "@/features/sucursales/queries";
import { enviarCorreo, remitenteTenant, type EnviarCorreoResult } from "@/lib/email/sparkpost";
import { armarPdfFactura } from "../pdf/armar-pdf-factura";
import { getFacturaDetalle, getXmlTimbrado } from "../repositories/facturas-repository";
import { getSaldoPendiente } from "../repositories/pagos-repository";
import { admiteCobro } from "../types";
import { plantillaCorreoRecordatorio } from "./plantilla-correo-recordatorio";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MENSAJE_MAX = 500;

/** `YYYY-MM-DDTHH:mm:ss` → `DD/MM/AAAA`, sin pasar por `Date` (la hora ya es local, sin offset). */
function fechaCorta(fechaTimbrado: string | null): string | null {
  return fechaTimbrado ? fechaTimbrado.slice(0, 10).split("-").reverse().join("/") : null;
}

/**
 * Recuerda al cliente el saldo de una factura a crédito — siempre a petición
 * del operador, nunca automático. El saldo se lee al momento de enviar, no se
 * confía en el que mostraba la pantalla: pudo registrarse un pago entretanto.
 */
export async function enviarRecordatorioPagoUseCase(
  idFactura: number,
  idCliente: number,
  slugCliente: string,
  correosDestino: string[],
  mensaje: string,
): Promise<EnviarCorreoResult> {
  if (correosDestino.length === 0) return { ok: false, error: "Captura al menos un correo." };
  if (!correosDestino.every((c) => EMAIL_REGEX.test(c))) return { ok: false, error: "Hay un correo inválido." };
  if (mensaje.length > MENSAJE_MAX) return { ok: false, error: `El mensaje admite hasta ${MENSAJE_MAX} caracteres.` };

  const factura = await getFacturaDetalle(idFactura, idCliente);
  if (!factura) return { ok: false, error: "Factura no encontrada." };
  if (factura.estado !== "timbrada" || !admiteCobro(factura.estatusCancelacion)) {
    return { ok: false, error: "Solo se puede recordar el pago de una factura vigente, sin una cancelación por resolver." };
  }

  const saldo = await getSaldoPendiente(idFactura, idCliente);
  if (saldo === null) return { ok: false, error: "Solo se lleva saldo de las facturas a crédito (PPD)." };
  if (saldo <= 0.009) return { ok: false, error: "Esta factura ya no tiene saldo pendiente." };

  const [xml, pdf, cuenta] = await Promise.all([
    getXmlTimbrado(idFactura, idCliente),
    armarPdfFactura(factura, idCliente),
    getDatosCobroEmpresa(factura.idEmpresaEmisora, idCliente),
  ]);

  const emisorNombre = factura.emisorNombre ?? "Tu proveedor";
  const referencia = `${factura.serie ?? ""}${factura.folio ?? ""}` || String(factura.id);
  const nombreArchivo = `factura-${factura.folioFiscal ?? factura.id}`;

  return enviarCorreo({
    remitente: remitenteTenant(slugCliente, `${emisorNombre} · Recordatorio de pago`) ?? undefined,
    para: correosDestino.map((email) => ({ email, nombre: factura.receptorNombre ?? undefined })),
    asunto: `Recordatorio de pago: factura ${referencia} de ${emisorNombre}`,
    html: plantillaCorreoRecordatorio({
      receptorNombre: factura.receptorNombre,
      emisorNombre,
      referencia,
      fecha: fechaCorta(factura.fechaTimbrado),
      total: Number(factura.total ?? 0),
      saldo,
      cuenta,
      mensaje: mensaje.trim() || null,
    }),
    adjuntos: [
      { nombre: `${nombreArchivo}.pdf`, tipoMime: "application/pdf", contenidoBase64: pdf.toString("base64") },
      ...(xml
        ? [{ nombre: `${nombreArchivo}.xml`, tipoMime: "application/xml", contenidoBase64: Buffer.from(xml).toString("base64") }]
        : []),
    ],
  });
}
