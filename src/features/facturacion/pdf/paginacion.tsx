import { Image, Link, StyleSheet, Text, View } from "@react-pdf/renderer";
import { env } from "@/lib/env";
import { NUVIO_HORIZONTAL_DATA_URL } from "./nuvio-assets";

/**
 * Piezas de paginación compartidas por los PDF de factura y de complemento de
 * pago: encabezado compacto en las páginas de continuación, pie con numeración
 * y banner promocional anclado al fondo de la última página.
 *
 * El pie y el banner son `fixed` + `absolute`: no ocupan lugar en el flujo, así
 * que el espacio se reserva aparte — el del pie con `paddingBottom` de la
 * página (`ESPACIO_PIE`) y el del banner con `ReservaBanner`, que debe ir
 * dentro del último bloque indivisible del documento.
 */

const BRAND_700 = "#15808d";
const AURORA_500 = "#58ced5";
const MUTED = "#6b7a7d";
const LINE = "#dbe4e5";

const ALTO_BANNER = 92;
/** `paddingBottom` que debe llevar toda `Page` que use `PiePagina`. */
export const ESPACIO_PIE = 44;

const styles = StyleSheet.create({
  continuacion: {
    backgroundColor: BRAND_700,
    borderBottomWidth: 3,
    borderBottomColor: AURORA_500,
    paddingHorizontal: 32,
    paddingVertical: 11,
    marginBottom: 20,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 16,
  },
  continuacionEmisor: { flex: 1 },
  continuacionNombre: { fontSize: 9, fontWeight: 700, color: "#ffffff" },
  continuacionDetalle: { fontSize: 7, color: "#e3f7f8", marginTop: 2 },
  continuacionDerecha: { alignItems: "flex-end" },
  pie: { position: "absolute", left: 0, right: 0, bottom: 0 },
  pieNumeracion: {
    marginHorizontal: 32,
    marginBottom: 16,
    paddingTop: 7,
    borderTopWidth: 1,
    borderTopColor: LINE,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7,
    color: MUTED,
  },
  banner: {
    height: ALTO_BANNER,
    backgroundColor: BRAND_700,
    borderTopWidth: 4,
    borderTopColor: AURORA_500,
    paddingHorizontal: 32,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
  },
  bannerTextos: { flex: 1 },
  bannerTitulo: { fontSize: 10, fontWeight: 700, color: "#ffffff" },
  bannerCuerpo: { fontSize: 7.5, color: "#e3f7f8", marginTop: 3, lineHeight: 1.4 },
  bannerCta: { fontSize: 7, fontWeight: 700, color: "#ffffff", marginTop: 6, letterSpacing: 0.3 },
  bannerLogoCarta: { backgroundColor: "#ffffff", borderRadius: 10, padding: 8, flexShrink: 0 },
  bannerLogo: { width: 76, height: 26, borderRadius: 4, objectFit: "contain" },
  reservaBanner: { height: ALTO_BANNER - ESPACIO_PIE + 14 },
});

/** Encabezado compacto de la página 2 en adelante. Debe ser el primer hijo en flujo de la `Page`. */
export function EncabezadoContinuacion({
  emisorNombre,
  emisorRfc,
  titulo,
  detalle,
}: {
  emisorNombre: string | null;
  emisorRfc: string | null;
  titulo: string;
  detalle: string;
}) {
  return (
    <View
      fixed
      render={({ pageNumber }) =>
        pageNumber > 1 ? (
          <View style={styles.continuacion}>
            <View style={styles.continuacionEmisor}>
              <Text style={styles.continuacionNombre}>{emisorNombre ?? "—"}</Text>
              <Text style={styles.continuacionDetalle}>{emisorRfc ?? "—"}</Text>
            </View>
            <View style={styles.continuacionDerecha}>
              <Text style={styles.continuacionNombre}>{titulo}</Text>
              <Text style={styles.continuacionDetalle}>{detalle}</Text>
            </View>
          </View>
        ) : null
      }
    />
  );
}

/**
 * Banner promocional de Nuvio: el receptor del CFDI también lo ve, así que
 * cada documento es un canal de adquisición (decisión del usuario). Va a todo
 * el ancho de la hoja, igual que el hero del encabezado.
 */
function BannerNuvio() {
  return (
    <View style={styles.banner}>
      <View style={styles.bannerTextos}>
        <Text style={styles.bannerTitulo}>¿Administras un negocio? Conoce Nuvio.</Text>
        <Text style={styles.bannerCuerpo}>
          Punto de venta, inventario, facturación CFDI 4.0 y contabilidad en una sola plataforma — rápida de
          implementar y fácil de usar, para dedicar menos tiempo a la administración y más a crecer.
        </Text>
        <Text style={styles.bannerCta}>nuvio.mx</Text>
      </View>
      <Link src={env.APP_URL} style={styles.bannerLogoCarta}>
        <Image style={styles.bannerLogo} src={NUVIO_HORIZONTAL_DATA_URL} />
      </Link>
    </View>
  );
}

/**
 * Numeración en las páginas intermedias; banner de Nuvio en la última. `totalPages`
 * solo existe en la pasada final de react-pdf (y sus tipos no lo declaran para `View`).
 */
export function PiePagina() {
  return (
    <View
      fixed
      style={styles.pie}
      render={({ pageNumber, totalPages }: { pageNumber: number; totalPages?: number }) => {
        if (!totalPages) return null;
        if (pageNumber === totalPages) return <BannerNuvio />;
        return (
          <View style={styles.pieNumeracion}>
            <Text>Continúa en la página {pageNumber + 1}</Text>
            <Text>
              Página {pageNumber} de {totalPages}
            </Text>
          </View>
        );
      }}
    />
  );
}

/** Hueco en flujo para que el banner anclado al fondo nunca tape contenido. */
export function ReservaBanner() {
  return <View style={styles.reservaBanner} />;
}
