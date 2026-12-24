import { BRAND_50, BRAND_700, escaparHtml, FUENTE, INK, LINE, plantillaCorreoBase } from "./plantilla-correo-base";

const formatoMoneda = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

function fila(etiqueta: string, valor: string, destacado = false): string {
  return `<tr>
    <td style="padding:5px 0;font-size:13px;color:${INK};font-family:${FUENTE};">${etiqueta}</td>
    <td style="padding:5px 0;font-size:${destacado ? "17px" : "13px"};font-weight:700;color:${destacado ? BRAND_700 : INK};text-align:right;font-family:${FUENTE};">${escaparHtml(valor)}</td>
  </tr>`;
}

function tarjeta(titulo: string, filas: string, fondo: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${fondo};border:1px solid ${LINE};border-radius:12px;margin-bottom:12px;">
    <tr>
      <td style="padding:18px 20px;">
        <p style="margin:0 0 8px;font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:${BRAND_700};font-family:${FUENTE};">${titulo}</p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${filas}</table>
      </td>
    </tr>
  </table>`;
}

/** HTML del recordatorio de pago de una factura a crédito, con la cuenta para transferir si el emisor la capturó. */
export function plantillaCorreoRecordatorio(datos: {
  receptorNombre: string | null;
  emisorNombre: string;
  /** Serie y folio, p. ej. "A12". */
  referencia: string;
  /** `DD/MM/AAAA`. */
  fecha: string | null;
  total: number;
  saldo: number;
  cuenta: { banco: string; clabe: string } | null;
  mensaje: string | null;
}): string {
  const saludo = datos.receptorNombre ? `Hola ${escaparHtml(datos.receptorNombre)},` : "Hola,";
  const parrafo = `margin:0 0 16px;font-size:15px;line-height:1.6;color:${INK};`;

  const factura = [
    fila("Factura", datos.referencia),
    datos.fecha ? fila("Fecha de emisión", datos.fecha) : "",
    fila("Total", formatoMoneda.format(datos.total)),
    fila("Saldo pendiente", formatoMoneda.format(datos.saldo), true),
  ].join("");

  const transferencia = datos.cuenta
    ? tarjeta(
        "Datos para transferir",
        [
          fila("Beneficiario", datos.emisorNombre),
          fila("Banco", datos.cuenta.banco),
          fila("CLABE", datos.cuenta.clabe),
          fila("Referencia", datos.referencia),
        ].join(""),
        "#ffffff",
      )
    : "";

  const contenido = `
    <p style="${parrafo}">${saludo}</p>
    <p style="${parrafo}">Te recordamos que tienes un saldo pendiente con <strong>${escaparHtml(datos.emisorNombre)}</strong>. Adjuntamos la factura en PDF y XML.</p>
    ${datos.mensaje ? `<p style="${parrafo}">${escaparHtml(datos.mensaje).replace(/\r?\n/g, "<br />")}</p>` : ""}
    ${tarjeta("Detalle de la factura", factura, BRAND_50)}
    ${transferencia}
    <p style="margin:8px 0 0;font-size:13px;line-height:1.6;color:${INK};">Si ya realizaste el pago, ignora este mensaje.</p>
  `;

  return plantillaCorreoBase({ contenido, nombreEmisor: datos.emisorNombre });
}
