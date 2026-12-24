import { BRAND_50, BRAND_700, escaparHtml, FUENTE, INK, LINE, plantillaCorreoBase } from "./plantilla-correo-base";

/** HTML del correo de envío de factura: los datos del CFDI y el enlace al validador del SAT. */
export function plantillaCorreoFactura({
  receptorNombre,
  emisorNombre,
  folioFiscal,
  urlValidacion,
  documento = "factura",
}: {
  receptorNombre: string | null;
  emisorNombre: string | null;
  folioFiscal: string | null;
  /** Mismo link codificado en el QR del PDF (`urlQrSat`) — `null` si falta algún dato del timbre para armarlo. */
  urlValidacion: string | null;
  documento?: "factura" | "nota de crédito";
}): string {
  const saludo = receptorNombre ? `Hola ${escaparHtml(receptorNombre)},` : "Hola,";
  const emisor = emisorNombre ?? "Tu proveedor";
  const nombreEmisor = escaparHtml(emisor);

  const contenido = `                <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:${INK};">${saludo}</p>
                <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:${INK};">
                  <strong>${nombreEmisor}</strong> te envía su ${documento} electrónica. Adjuntamos el PDF y el XML timbrados de este CFDI.
                </p>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BRAND_50};border-radius:12px;margin-bottom:${urlValidacion ? "12px" : "8px"};">
                  <tr>
                    <td style="padding:18px 20px;">
                      <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:${BRAND_700};font-family:${FUENTE};">Folio fiscal (UUID)</p>
                      <p style="margin:4px 0 0;font-size:13px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:${INK};word-break:break-all;">${folioFiscal ?? "—"}</p>
                    </td>
                  </tr>
                </table>
                ${
                  urlValidacion
                    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid ${LINE};border-radius:12px;margin-bottom:8px;">
                  <tr>
                    <td style="padding:18px 20px;text-align:center;">
                      <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:${BRAND_700};font-family:${FUENTE};">Verifica la autenticidad de tu ${documento}</p>
                      <p style="margin:6px 0 0;font-size:13px;line-height:1.5;color:${INK};font-family:${FUENTE};">Consulta este CFDI directamente en el validador del SAT, con el mismo enlace que codifica el QR del PDF.</p>
                      <a href="${urlValidacion}" style="display:inline-block;margin-top:12px;background:${BRAND_700};color:#ffffff;font-weight:700;font-size:13px;padding:12px 26px;border-radius:999px;text-decoration:none;font-family:${FUENTE};">Verificar en el SAT →</a>
                    </td>
                  </tr>
                </table>`
                    : ""
                }
`;

  return plantillaCorreoBase({ contenido, nombreEmisor: emisor });
}
