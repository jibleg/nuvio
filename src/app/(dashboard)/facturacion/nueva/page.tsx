import { redirect } from "next/navigation";
import { ROUTES } from "@/config/routes";

/** Ruta anterior de "Nueva factura": ahora vive dentro de "Facturar". */
export default function NuevaFacturaLegacyPage() {
  redirect(ROUTES.nuevaFactura);
}
