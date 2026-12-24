import { Document, Page, StyleSheet, Text, View, Image, Link } from "@react-pdf/renderer";
import type { DatosTimbre } from "@/lib/cfdi/tfd";
import { env } from "@/lib/env";
import { describirPeriodoGlobal } from "@/lib/cfdi/global";
import { describirRetenciones, ETIQUETA_IVA, impuestosCfdi, totalesFactura } from "@/lib/cfdi/impuestos";
import { cantidadEnLetras } from "@/lib/cfdi/numero-a-letras";
import type { FacturaDetalle } from "../types";
import { NUVIO_ICON_DATA_URL } from "./nuvio-assets";
import { EncabezadoContinuacion, ESPACIO_PIE, PiePagina, ReservaBanner } from "./paginacion";

const BRAND_700 = "#15808d";
const AURORA_500 = "#58ced5";
const INK = "#1a2b2f";
const MUTED = "#6b7a7d";
const LINE = "#dbe4e5";
const SUNRISE = "#b3720a";
const SUNRISE_BG = "#fdf3e0";

/** Etiquetas legibles (clave + descripción SAT) y domicilios que exige la representación impresa — resueltas en `armar-pdf-factura.tsx`, el documento solo las pinta. */
export type DatosFiscalesPdf = {
  regimenEmisor: string;
  regimenReceptor: string;
  uso: string;
  formaPago: string;
  metodoPago: string;
  moneda: string;
  /** CP del lugar de expedición (domicilio del emisor), `null` si no se pudo resolver. */
  lugarExpedicion: string | null;
  /** CP del domicilio fiscal del receptor. */
  domicilioReceptor: string | null;
};

const styles = StyleSheet.create({
  page: { fontSize: 9, color: INK, fontFamily: "Helvetica", paddingBottom: ESPACIO_PIE },
  hero: {
    backgroundColor: BRAND_700,
    paddingHorizontal: 32,
    paddingTop: 26,
    paddingBottom: 18,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  heroAcento: { height: 4, backgroundColor: AURORA_500 },
  separadorHero: { height: 20 },
  heroEmisor: { flexDirection: "row", alignItems: "center", gap: 10, maxWidth: 300 },
  heroLogoCarta: { backgroundColor: "#ffffff", borderRadius: 10, padding: 5 },
  heroLogo: { width: 30, height: 30, borderRadius: 6, objectFit: "contain" },
  heroEmisorNombre: { fontSize: 13, fontWeight: 700, color: "#ffffff" },
  heroEmisorRfc: { fontSize: 8, color: "#e3f7f8", marginTop: 1 },
  heroDerecha: { alignItems: "flex-end" },
  heroTitulo: { fontSize: 11, fontWeight: 700, color: "#ffffff", letterSpacing: 0.5 },
  heroFolio: { fontSize: 7, color: "#e3f7f8", marginTop: 3, maxWidth: 220, textAlign: "right" },
  heroSerieFolio: { fontSize: 7, color: "#e3f7f8", marginTop: 2 },
  /** Sin padding vertical: al partirse entre páginas dejaría huecos; el inferior lo pone la `Page`. */
  body: { paddingHorizontal: 32 },
  bloque: { borderWidth: 1, borderColor: LINE, borderRadius: 6, padding: 10, marginBottom: 10 },
  filaBloques: { flexDirection: "row", gap: 10, alignItems: "stretch" },
  bloqueMitad: { flex: 1 },
  etiqueta: { fontSize: 7, color: MUTED, textTransform: "uppercase", marginBottom: 2 },
  valor: { fontSize: 9, marginBottom: 4 },
  filaDato: { marginBottom: 5 },
  filaDatoEtiqueta: { fontSize: 6.5, color: MUTED, textTransform: "uppercase" },
  filaDatoValor: { fontSize: 8, color: INK, marginTop: 1 },
  comprobanteInfo: {
    flexDirection: "row",
    backgroundColor: "#f2f6f6",
    borderRadius: 6,
    marginBottom: 10,
  },
  comprobanteCol: { flex: 1, paddingVertical: 8, paddingHorizontal: 10 },
  tablaHeader: {
    flexDirection: "row",
    gap: 8,
    backgroundColor: "#f2f6f6",
    paddingVertical: 5,
    paddingHorizontal: 6,
    fontSize: 6.5,
    color: MUTED,
    textTransform: "uppercase",
  },
  tablaFila: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    paddingVertical: 5,
    paddingHorizontal: 6,
    borderBottomWidth: 1,
    borderBottomColor: LINE,
    fontSize: 8,
  },
  colDescripcion: { flex: 1 },
  retenciones: { fontSize: 7, color: MUTED, marginTop: 1 },
  colClave: { width: 44 },
  colUnidad: { width: 32 },
  colCantidad: { width: 30, textAlign: "right" },
  colPrecio: { width: 60, textAlign: "right" },
  colImporte: { width: 60, textAlign: "right" },
  colIva: { width: 54, textAlign: "right" },
  filaTotales: { marginTop: 12, flexDirection: "row", gap: 16, alignItems: "flex-start" },
  letrasCol: { flex: 1 },
  letrasEtiqueta: { fontSize: 6.5, color: MUTED, textTransform: "uppercase" },
  letrasValor: { fontSize: 8, color: BRAND_700, fontWeight: 700, marginTop: 2 },
  totales: { alignItems: "flex-end" },
  totalLinea: { flexDirection: "row", gap: 16, marginBottom: 2 },
  totalEtiqueta: { color: MUTED },
  totalFinal: { fontSize: 11, fontWeight: 700, marginTop: 4, color: BRAND_700 },
  relacionadoBloque: {
    marginTop: 10,
    borderWidth: 1,
    borderColor: LINE,
    borderRadius: 6,
    padding: 10,
  },
  timbreCard: {
    marginTop: 18,
    borderWidth: 1,
    borderColor: LINE,
    borderRadius: 8,
    overflow: "hidden",
  },
  timbreTitulo: {
    backgroundColor: "#f2f6f6",
    color: BRAND_700,
    fontSize: 8,
    fontWeight: 700,
    textTransform: "uppercase",
    letterSpacing: 0.4,
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  timbreCuerpo: { padding: 10 },
  timbreFilaSuperior: { flexDirection: "row", gap: 12 },
  qr: { width: 66, height: 66 },
  timbreDatos: { flex: 1, gap: 4 },
  timbreDatoEtiqueta: { fontSize: 6, color: MUTED, textTransform: "uppercase" },
  timbreDatoValor: { fontSize: 7, color: INK, marginTop: 0.5 },
  cadenaEtiqueta: { fontSize: 6, color: MUTED, textTransform: "uppercase", marginTop: 8 },
  cadenaValor: { fontSize: 5.5, color: MUTED, marginTop: 2, lineHeight: 1.5, fontFamily: "Courier" },
  leyenda: { marginTop: 10, fontSize: 6.5, color: MUTED, textAlign: "center" },
  avisoBorrador: {
    flex: 1,
    borderWidth: 1,
    borderColor: SUNRISE,
    backgroundColor: SUNRISE_BG,
    borderRadius: 6,
    padding: 10,
  },
  avisoBorradorTexto: { fontSize: 7.5, color: SUNRISE, fontWeight: 700, textAlign: "center" },
  avisoPruebaBanda: { backgroundColor: SUNRISE, paddingVertical: 5, paddingHorizontal: 32 },
  avisoPruebaBandaTexto: {
    fontSize: 7.5,
    fontWeight: 700,
    color: "#ffffff",
    textAlign: "center",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  marcaAguaPrueba: {
    position: "absolute",
    top: 340,
    left: 56,
    width: 500,
    fontSize: 72,
    fontWeight: 900,
    color: SUNRISE,
    opacity: 0.15,
    textAlign: "center",
    letterSpacing: 6,
    transform: "rotate(-30deg)",
  },
});

const formatoMoneda = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
/** Hasta 4 decimales, los que admite el precio: con 2 se vería "$0.12 × 1,000 = $123.40". */
const formatoPrecio = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 4 });

/** Una fila indivisible más alta que la hoja se recortaría: solo esas (por saltos de línea; ~40 caracteres por renglón) pueden partirse. */
function esDescripcionEnorme(descripcion: string): boolean {
  const renglones = descripcion.split("\n").reduce((acc, linea) => acc + Math.max(1, Math.ceil(linea.length / 40)), 0);
  return renglones > 45;
}

const TIPO_RELACION_LABEL: Record<string, string> = {
  "01": "01 - Nota de crédito de los documentos relacionados",
  "03": "03 - Devolución de mercancía sobre facturas previas",
  "04": "04 - Sustitución de los CFDI previos",
};

/** Vista previa de borrador (sin timbrar): reemplaza el QR/sello por un aviso claro de que el documento no tiene validez fiscal. */
function AvisoBorrador({ texto }: { texto: string }) {
  return (
    <View style={styles.avisoBorrador}>
      <Text style={styles.avisoBorradorTexto}>{texto}</Text>
    </View>
  );
}

const fechaImpresion = () =>
  new Date().toLocaleString("es-MX", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

export function FacturaPdfDocument({
  factura,
  timbre,
  qrDataUrl,
  logoDataUrl,
  datosFiscales,
}: {
  factura: FacturaDetalle;
  /** `null` = borrador sin timbrar todavía (vista previa); el documento nunca ha sido timbrado. */
  timbre: DatosTimbre | null;
  qrDataUrl: string | null;
  logoDataUrl?: string | null;
  datosFiscales: DatosFiscalesPdf;
}) {
  const esBorrador = !timbre;
  /** Timbrada, pero contra el ambiente de pruebas (sandbox) del PAC: el folio fiscal existe pero no tiene validez fiscal ante el SAT. */
  const esPrueba = !esBorrador && factura.ambienteTimbrado === "sandbox";
  const documento = factura.tipo === "egreso" ? "NOTA DE CRÉDITO" : factura.esGlobal ? "FACTURA GLOBAL" : "FACTURA";
  const { subtotal, traslados, retencionIsr, retencionIva, total } = totalesFactura(factura.conceptos);

  return (
    <Document>
      <Page size="LETTER" style={styles.page}>
        {esPrueba && (
          <Text style={styles.marcaAguaPrueba} fixed>
            PRUEBA
          </Text>
        )}
        <EncabezadoContinuacion
          emisorNombre={factura.emisorNombre}
          emisorRfc={factura.emisorRfc}
          titulo={`${documento} · ${esBorrador ? "BORRADOR" : esPrueba ? "PRUEBA" : "CFDI 4.0"}`}
          detalle={
            esBorrador
              ? "Vista previa — sin folio fiscal"
              : `Serie ${factura.serie ?? "—"} · Folio ${factura.folio ?? "—"} · ${factura.folioFiscal}`
          }
        />
        <View style={styles.hero}>
          <View style={styles.heroEmisor}>
            <Link src={env.APP_URL} style={styles.heroLogoCarta}>
              <Image style={styles.heroLogo} src={logoDataUrl ?? NUVIO_ICON_DATA_URL} />
            </Link>
            <View>
              <Text style={styles.heroEmisorNombre}>{factura.emisorNombre ?? "—"}</Text>
              <Text style={styles.heroEmisorRfc}>{factura.emisorRfc ?? "—"}</Text>
            </View>
          </View>
          <View style={styles.heroDerecha}>
            <Text style={styles.heroTitulo}>
              {`${documento} · ${esBorrador ? "BORRADOR" : esPrueba ? "CFDI 4.0 · PRUEBA" : "CFDI 4.0"}`}
            </Text>
            {esBorrador ? (
              <Text style={styles.heroFolio}>Vista previa — sin folio fiscal</Text>
            ) : (
              <>
                <Text style={styles.heroFolio}>{factura.folioFiscal}</Text>
                <Text style={styles.heroSerieFolio}>
                  Serie {factura.serie ?? "—"} · Folio {factura.folio ?? "—"}
                </Text>
                <Text style={styles.heroSerieFolio}>{factura.fechaTimbrado ?? ""}</Text>
              </>
            )}
          </View>
        </View>
        <View style={styles.heroAcento} />
        {esPrueba && (
          <View style={styles.avisoPruebaBanda}>
            <Text style={styles.avisoPruebaBandaTexto}>
              Documento de prueba — timbrado en ambiente sandbox, sin validez fiscal ante el SAT
            </Text>
          </View>
        )}

        <View style={styles.separadorHero} />

        <View style={styles.body}>
          <View style={styles.filaBloques}>
            <View style={[styles.bloque, styles.bloqueMitad]}>
              <Text style={styles.etiqueta}>Emisor</Text>
              <Text style={styles.valor}>{factura.emisorNombre ?? "—"}</Text>
              <Text style={styles.valor}>{factura.emisorRfc ?? "—"}</Text>
              <View style={styles.filaDato}>
                <Text style={styles.filaDatoEtiqueta}>Régimen fiscal</Text>
                <Text style={styles.filaDatoValor}>{datosFiscales.regimenEmisor}</Text>
              </View>
              <View style={styles.filaDato}>
                <Text style={styles.filaDatoEtiqueta}>Lugar de expedición (C.P.)</Text>
                <Text style={styles.filaDatoValor}>{datosFiscales.lugarExpedicion ?? "—"}</Text>
              </View>
            </View>
            <View style={[styles.bloque, styles.bloqueMitad]}>
              <Text style={styles.etiqueta}>Receptor</Text>
              <Text style={styles.valor}>{factura.receptorNombre ?? "—"}</Text>
              <Text style={styles.valor}>{factura.receptorRfc ?? "—"}</Text>
              <View style={styles.filaDato}>
                <Text style={styles.filaDatoEtiqueta}>Uso de CFDI</Text>
                <Text style={styles.filaDatoValor}>{datosFiscales.uso}</Text>
              </View>
              <View style={styles.filaDato}>
                <Text style={styles.filaDatoEtiqueta}>Régimen fiscal</Text>
                <Text style={styles.filaDatoValor}>{datosFiscales.regimenReceptor}</Text>
              </View>
              <View style={styles.filaDato}>
                <Text style={styles.filaDatoEtiqueta}>Domicilio fiscal (C.P.)</Text>
                <Text style={styles.filaDatoValor}>{datosFiscales.domicilioReceptor ?? "—"}</Text>
              </View>
            </View>
          </View>

          <View style={styles.comprobanteInfo}>
            <View style={styles.comprobanteCol}>
              <Text style={styles.filaDatoEtiqueta}>Forma de pago</Text>
              <Text style={styles.filaDatoValor}>{datosFiscales.formaPago}</Text>
            </View>
            <View style={styles.comprobanteCol}>
              <Text style={styles.filaDatoEtiqueta}>Método de pago</Text>
              <Text style={styles.filaDatoValor}>{datosFiscales.metodoPago}</Text>
            </View>
            <View style={styles.comprobanteCol}>
              <Text style={styles.filaDatoEtiqueta}>Moneda</Text>
              <Text style={styles.filaDatoValor}>{datosFiscales.moneda}</Text>
            </View>
            {factura.global && (
              <View style={styles.comprobanteCol}>
                <Text style={styles.filaDatoEtiqueta}>Periodo que ampara</Text>
                <Text style={styles.filaDatoValor}>{describirPeriodoGlobal(factura.global)}</Text>
              </View>
            )}
          </View>

          {/* El encabezado de columnas se repite si la tabla continúa en otra página; ninguna fila se parte. */}
          <View>
            <View style={styles.tablaHeader} fixed>
              <Text style={styles.colDescripcion}>Descripción</Text>
              <Text style={styles.colClave}>Clave</Text>
              <Text style={styles.colUnidad}>Unidad</Text>
              <Text style={styles.colCantidad}>Cant.</Text>
              <Text style={styles.colPrecio}>P. unitario</Text>
              <Text style={styles.colImporte}>Importe</Text>
              <Text style={styles.colIva}>IVA</Text>
            </View>
            {factura.conceptos.map((c, i) => {
              const { traslado } = impuestosCfdi(c.importe, c);
              const retenciones = describirRetenciones(c);
              return (
                <View key={i} style={styles.tablaFila} wrap={esDescripcionEnorme(c.descripcion)}>
                  <View style={styles.colDescripcion}>
                    <Text>{c.identificacion ? `${c.descripcion} · ${c.identificacion}` : c.descripcion}</Text>
                    {retenciones !== "" && <Text style={styles.retenciones}>{retenciones}</Text>}
                  </View>
                  <Text style={styles.colClave}>{c.claveProdServ}</Text>
                  <Text style={styles.colUnidad}>{c.claveUnidad}</Text>
                  <Text style={styles.colCantidad}>{c.cantidad}</Text>
                  <Text style={styles.colPrecio}>{formatoPrecio.format(c.valorUnitario)}</Text>
                  <Text style={styles.colImporte}>{formatoMoneda.format(c.importe)}</Text>
                  <Text style={styles.colIva}>{traslado && traslado.importe !== null ? formatoMoneda.format(traslado.importe) : ETIQUETA_IVA[c.iva]}</Text>
                </View>
              );
            })}
          </View>

          <View style={styles.filaTotales} wrap={false}>
            <View style={styles.letrasCol}>
              <Text style={styles.letrasEtiqueta}>Cantidad con letras</Text>
              <Text style={styles.letrasValor}>{cantidadEnLetras(total)}</Text>
            </View>
            <View style={styles.totales}>
              <View style={styles.totalLinea}>
                <Text style={styles.totalEtiqueta}>Subtotal</Text>
                <Text>{formatoMoneda.format(subtotal)}</Text>
              </View>
              {traslados.map((t) => (
                <View key={t.iva} style={styles.totalLinea}>
                  <Text style={styles.totalEtiqueta}>
                    {t.iva === "exento" ? "Importe exento de IVA" : `IVA ${ETIQUETA_IVA[t.iva]}`}
                  </Text>
                  <Text>{formatoMoneda.format(t.iva === "exento" ? t.base : t.importe)}</Text>
                </View>
              ))}
              {retencionIsr > 0 && (
                <View style={styles.totalLinea}>
                  <Text style={styles.totalEtiqueta}>ISR retenido</Text>
                  <Text>-{formatoMoneda.format(retencionIsr)}</Text>
                </View>
              )}
              {retencionIva > 0 && (
                <View style={styles.totalLinea}>
                  <Text style={styles.totalEtiqueta}>IVA retenido</Text>
                  <Text>-{formatoMoneda.format(retencionIva)}</Text>
                </View>
              )}
              <Text style={styles.totalFinal}>Total {formatoMoneda.format(total)}</Text>
            </View>
          </View>

          {factura.cfdiRelacionado && (
            <View style={styles.relacionadoBloque} wrap={false}>
              <Text style={styles.etiqueta}>CFDI relacionado</Text>
              <View style={styles.filaDato}>
                <Text style={styles.filaDatoEtiqueta}>Tipo de relación</Text>
                <Text style={styles.filaDatoValor}>
                  {(factura.tipoRelacion && TIPO_RELACION_LABEL[factura.tipoRelacion]) ?? factura.tipoRelacion ?? "—"}
                </Text>
              </View>
              <View style={styles.filaDato}>
                <Text style={styles.filaDatoEtiqueta}>Folio fiscal</Text>
                <Text style={styles.filaDatoValor}>{factura.cfdiRelacionado}</Text>
              </View>
            </View>
          )}

          {/* Bloque indivisible: el timbre (QR, cadena y sellos) pasa completo a la página siguiente si no cabe. */}
          <View wrap={false}>
            {esBorrador ? (
              <View style={{ marginTop: 18 }}>
                <AvisoBorrador texto="BORRADOR — vista previa sin validez fiscal. Este documento aún no ha sido timbrado ante el SAT." />
              </View>
            ) : (
              <View style={styles.timbreCard}>
                <Text style={styles.timbreTitulo}>Información del timbre fiscal</Text>
                <View style={styles.timbreCuerpo}>
                  <View style={styles.timbreFilaSuperior}>
                    {qrDataUrl && <Image style={styles.qr} src={qrDataUrl} />}
                    <View style={styles.timbreDatos}>
                      <View>
                        <Text style={styles.timbreDatoEtiqueta}>Folio fiscal (UUID)</Text>
                        <Text style={styles.timbreDatoValor}>{factura.folioFiscal}</Text>
                      </View>
                      <View>
                        <Text style={styles.timbreDatoEtiqueta}>Fecha y hora de certificación</Text>
                        <Text style={styles.timbreDatoValor}>{factura.fechaTimbrado ?? "—"}</Text>
                      </View>
                      <View>
                        <Text style={styles.timbreDatoEtiqueta}>RFC del proveedor de certificación</Text>
                        <Text style={styles.timbreDatoValor}>{timbre.rfcProvCertif ?? "—"}</Text>
                      </View>
                      <View>
                        <Text style={styles.timbreDatoEtiqueta}>No. de serie del certificado del SAT</Text>
                        <Text style={styles.timbreDatoValor}>{timbre.noCertificadoSat ?? "—"}</Text>
                      </View>
                    </View>
                  </View>

                  <Text style={styles.cadenaEtiqueta}>Cadena original del complemento de certificación digital del SAT</Text>
                  <Text style={styles.cadenaValor}>{timbre.cadenaOriginal ?? "—"}</Text>

                  <Text style={styles.cadenaEtiqueta}>Sello del comprobante fiscal digital</Text>
                  <Text style={styles.cadenaValor}>{timbre.selloCfdi ?? "—"}</Text>

                  <Text style={styles.cadenaEtiqueta}>Sello digital del SAT</Text>
                  <Text style={styles.cadenaValor}>{timbre.selloSat ?? "—"}</Text>
                </View>
              </View>
            )}

            <Text style={styles.leyenda}>
              {esBorrador ? "" : "Este documento es una representación impresa de un CFDI 4.0 · "}
              Fecha de impresión: {fechaImpresion()}
            </Text>
            <ReservaBanner />
          </View>
        </View>

        <PiePagina />
      </Page>
    </Document>
  );
}
