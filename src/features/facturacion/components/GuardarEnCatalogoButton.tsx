"use client";

import { useEffect, useState, useTransition } from "react";
import { BookmarkPlus, Check, Loader2 } from "lucide-react";
import { useSession } from "@/features/auth/components/SessionProvider";
import { createProductoAction } from "@/features/productos-facturacion/actions";
import { PRODUCTOS_MANAGE } from "@/features/productos-facturacion/permisos";
import type { ConceptoInput } from "../types";

/** Límite de Concepto/@Descripcion en CFDI 4.0 (y del catálogo); el concepto libre admite más. */
const MAX_DESCRIPCION_CATALOGO = 1000;

type TipoProducto = "producto" | "servicio";

/**
 * Las claves SAT de los segmentos 70 en adelante son servicios; las demás,
 * bienes. Basta para clasificar el alta rápida; se corrige en el catálogo.
 */
function inferirTipo(claveProdServ: string): TipoProducto {
  return Number(claveProdServ.slice(0, 2)) >= 70 ? "servicio" : "producto";
}

/**
 * Alta rápida del concepto capturado a mano en el catálogo de productos y
 * servicios. Solo se muestra con `catalogos.cfdi.write` (la acción vuelve a
 * exigirlo en el servidor).
 */
export function GuardarEnCatalogoButton({
  concepto,
  validar,
  onError,
}: {
  concepto: ConceptoInput;
  /** Misma validación que "Agregar a la factura": devuelve el mensaje de error o null. */
  validar: () => string | null;
  onError: (mensaje: string | null) => void;
}) {
  const { permisos } = useSession();
  const [guardadoComo, setGuardadoComo] = useState<TipoProducto | null>(null);
  const [isPending, startTransition] = useTransition();

  // Solo los datos que se guardan en el catálogo reactivan el botón (no la cantidad).
  const { idServicio, idUnidad, descripcion, valorUnitario, iva, retencionIva, retencionIsr } = concepto;
  useEffect(
    () => setGuardadoComo(null),
    [idServicio, idUnidad, descripcion, valorUnitario, iva, retencionIva, retencionIsr],
  );

  if (!permisos.includes(PRODUCTOS_MANAGE)) return null;

  function guardar() {
    const mensaje = validar();
    if (mensaje) return onError(mensaje);
    if (concepto.descripcion.trim().length > MAX_DESCRIPCION_CATALOGO) {
      return onError(`Para el catálogo la descripción admite máximo ${MAX_DESCRIPCION_CATALOGO} caracteres.`);
    }
    onError(null);
    const tipo = inferirTipo(concepto.claveProdServ);
    startTransition(async () => {
      const result = await createProductoAction({
        tipo,
        codigo: "",
        descripcion: concepto.descripcion,
        idServicio: concepto.idServicio,
        idUnidad: concepto.idUnidad,
        precio: concepto.valorUnitario,
        iva,
        retencionIva,
        retencionIsr,
      });
      if ("error" in result) return onError(result.error);
      setGuardadoComo(tipo);
    });
  }

  return (
    <button
      type="button"
      onClick={guardar}
      disabled={isPending || guardadoComo !== null}
      title="Agrega este concepto a tu catálogo de productos y servicios para reutilizarlo"
      className="ml-auto inline-flex items-center gap-2 rounded-full border border-line px-4 py-2.5 text-sm font-semibold text-ink-soft transition-colors hover:border-brand-300 hover:text-brand-700 disabled:cursor-default disabled:hover:border-line disabled:hover:text-ink-soft dark:hover:text-brand-300"
    >
      {isPending ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : guardadoComo ? (
        <Check className="h-4 w-4 text-brand-600" />
      ) : (
        <BookmarkPlus className="h-4 w-4" />
      )}
      {guardadoComo ? `Guardado como ${guardadoComo}` : "Guardar en catálogo"}
    </button>
  );
}
