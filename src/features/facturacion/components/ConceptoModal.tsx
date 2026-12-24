"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Package, Plus } from "lucide-react";
import { ImpuestosFields } from "@/components/ui/ImpuestosFields";
import { Modal } from "@/components/ui/Modal";
import { useSession } from "@/features/auth/components/SessionProvider";
import { ProductoForm } from "@/features/productos-facturacion/components/ProductoForm";
import { PRODUCTOS_MANAGE } from "@/features/productos-facturacion/permisos";
import type { ProductoGuardado } from "@/features/productos-facturacion/types";
import { IMPUESTOS_POR_DEFECTO } from "@/lib/cfdi/impuestos";
import { notifySuccess } from "@/lib/toast";
import { buscarClaveProdServAction, buscarClaveUnidadAction, buscarProductosCatalogoAction } from "../actions";
import type { ConceptoInput } from "../types";
import { ClaveSearchInput } from "@/components/ui/ClaveSearchInput";
import { TotalesDesglose } from "./TotalesDesglose";
import { GuardarEnCatalogoButton } from "./GuardarEnCatalogoButton";

const inputClass =
  "w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink outline-none transition-all placeholder:text-muted focus:border-brand-400 focus:ring-4 focus:ring-brand-400/20";
const labelClass = "mb-1.5 block text-sm font-semibold text-ink-soft";

const formatoMoneda = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

function validar(valores: ConceptoInput): string | null {
  if (!valores.idServicio) return "Selecciona una clave de producto/servicio.";
  if (!valores.idUnidad) return "Selecciona una clave de unidad.";
  if (!valores.descripcion.trim()) return "Captura una descripción.";
  if (!Number.isInteger(valores.cantidad) || valores.cantidad <= 0) {
    return "La cantidad debe ser un número entero mayor a 0.";
  }
  if (!(valores.valorUnitario > 0)) return "El precio unitario debe ser mayor a 0.";
  return null;
}

function vacio(): ConceptoInput {
  return {
    idServicio: 0,
    claveProdServ: "",
    idUnidad: 0,
    claveUnidad: "",
    descripcion: "",
    cantidad: 1,
    valorUnitario: 0,
    ...IMPUESTOS_POR_DEFECTO,
  };
}

/** Alta/edición de un concepto de factura, en modal — coherente con el resto de Nuvio (Sucursales, Clientes). */
export function ConceptoModal({
  open,
  initial,
  onClose,
  onGuardar,
}: {
  open: boolean;
  initial: ConceptoInput | null;
  onClose: () => void;
  onGuardar: (concepto: ConceptoInput) => void;
}) {
  const [valores, setValores] = useState<ConceptoInput>(initial ?? vacio());
  const [error, setError] = useState<string | null>(null);
  // Tal cual vino del catálogo (sin editar): guardarlo otra vez lo duplicaría.
  const [isDelCatalogo, setIsDelCatalogo] = useState(false);
  // El alta de producto toma el lugar del concepto en este mismo modal (sin
  // encimar otro); lo ya capturado se conserva al volver.
  const [creandoProducto, setCreandoProducto] = useState(false);
  const { permisos } = useSession();

  useEffect(() => {
    if (open) {
      setValores(initial ?? vacio());
      setError(null);
      setIsDelCatalogo(false);
      setCreandoProducto(false);
    }
  }, [open, initial]);

  function actualizar(cambios: Partial<ConceptoInput>, desdeCatalogo = false) {
    setValores((prev) => ({ ...prev, ...cambios }));
    setError(null);
    // La cantidad es propia de cada factura, no del producto del catálogo.
    const tocaDatosDelProducto = Object.keys(cambios).some((campo) => campo !== "cantidad");
    if (tocaDatosDelProducto) setIsDelCatalogo(desdeCatalogo);
  }

  function usarProductoCreado(producto: ProductoGuardado) {
    actualizar(
      {
        idServicio: producto.idServicio,
        claveProdServ: producto.claveProdServ,
        idUnidad: producto.idUnidad,
        claveUnidad: producto.claveUnidad,
        descripcion: producto.descripcion,
        valorUnitario: producto.precio,
        iva: producto.iva,
        retencionIva: producto.retencionIva,
        retencionIsr: producto.retencionIsr,
      },
      true,
    );
    setCreandoProducto(false);
    notifySuccess(`${producto.tipo === "servicio" ? "Servicio" : "Producto"} agregado a tu catálogo.`);
  }

  function guardar() {
    const mensaje = validar(valores);
    if (mensaje) return setError(mensaje);
    onGuardar(valores);
  }

  const importe = valores.cantidad * valores.valorUnitario;

  if (creandoProducto) {
    const volver = () => setCreandoProducto(false);
    return (
      <Modal
        open={open}
        onClose={volver}
        title="Nuevo producto o servicio"
        description="Se guarda en tu catálogo y se usa en este concepto."
        size="xl"
        closeOnOverlayClick={false}
      >
        <ProductoForm mode="create" onSuccess={usarProductoCreado} onCancel={volver} />
      </Modal>
    );
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? "Editar concepto" : "Agregar concepto"}
      description="Producto o servicio incluido en la factura."
      size="xl"
      closeOnOverlayClick={false}
    >
      <div className="space-y-4">
        <div className="rounded-xl border border-dashed border-brand-300/60 bg-brand-50/40 p-3.5 dark:bg-brand-500/5">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <span className="flex items-center gap-1.5 text-sm font-semibold text-ink-soft">
              <Package className="h-4 w-4 text-brand-600" />
              Desde tu catálogo de productos y servicios
            </span>
            {permisos.includes(PRODUCTOS_MANAGE) && (
              <button
                type="button"
                onClick={() => setCreandoProducto(true)}
                className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 transition-colors hover:text-brand-600 dark:text-brand-300"
              >
                <Plus className="h-4 w-4" />
                Nuevo producto o servicio
              </button>
            )}
          </div>
          <ClaveSearchInput
            placeholder="Buscar por descripción o código…"
            valorMostrado=""
            buscar={buscarProductosCatalogoAction}
            onSeleccionar={(producto) =>
              actualizar(
                {
                  idServicio: producto.idServicio,
                  claveProdServ: producto.claveProdServ,
                  idUnidad: producto.idUnidad,
                  claveUnidad: producto.claveUnidad,
                  descripcion: producto.descripcion ?? "",
                  valorUnitario: producto.precio,
                  iva: producto.iva,
                  retencionIva: producto.retencionIva,
                  retencionIsr: producto.retencionIsr,
                },
                true,
              )
            }
          />
          <p className="mt-1.5 text-xs text-muted">
            Llena las claves SAT, descripción y precio; puedes ajustarlos para esta factura.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.6fr]">
          <div>
            <span className={labelClass}>Clave producto/servicio (SAT)</span>
            <ClaveSearchInput
              placeholder="Buscar clave o descripción…"
              valorMostrado={valores.claveProdServ}
              buscar={buscarClaveProdServAction}
              onSeleccionar={(item) => actualizar({ idServicio: item.id, claveProdServ: item.clave })}
            />
          </div>
          <div>
            <span className={labelClass}>Clave unidad (SAT)</span>
            <ClaveSearchInput
              placeholder="Buscar unidad…"
              valorMostrado={valores.claveUnidad}
              buscar={buscarClaveUnidadAction}
              onSeleccionar={(item) => actualizar({ idUnidad: item.id, claveUnidad: item.clave })}
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-1">
            <span className={labelClass}>Descripción</span>
            <input
              className={inputClass}
              value={valores.descripcion}
              onChange={(e) => actualizar({ descripcion: e.target.value })}
              placeholder="Lo que verá el cliente en el CFDI"
            />
          </div>
        </div>

        {/* El resumen va siempre visible y al lado: si apareciera al haber importe, el modal crecería y saldría scroll. */}
        <div className="grid gap-4 lg:grid-cols-[1fr_15rem]">
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <div>
                <span className={labelClass}>Cantidad</span>
                <input
                  type="number"
                  min={1}
                  step={1}
                  className={inputClass}
                  value={valores.cantidad}
                  onChange={(e) => actualizar({ cantidad: Number(e.target.value) })}
                />
              </div>
              <div>
                <span className={labelClass}>Precio unitario</span>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  className={inputClass}
                  value={valores.valorUnitario}
                  onChange={(e) => actualizar({ valorUnitario: Number(e.target.value) })}
                />
              </div>
              <div>
                <span className={labelClass}>Importe</span>
                <input className={inputClass} disabled value={formatoMoneda.format(importe)} />
              </div>
            </div>
            <ImpuestosFields
              valor={{ iva: valores.iva, retencionIva: valores.retencionIva, retencionIsr: valores.retencionIsr }}
              onChange={actualizar}
            />
          </div>
          <div className="rounded-xl border border-line bg-cloud/40 p-3.5">
            <span className={labelClass}>Resumen</span>
            <TotalesDesglose conceptos={[{ ...valores, importe }]} className="w-full" />
          </div>
        </div>

        <div className="flex min-h-[59px] flex-wrap items-center gap-3 border-t border-line pt-4">
          <button
            type="button"
            onClick={guardar}
            className="inline-flex items-center gap-2 rounded-full bg-brand-700 px-5 py-2.5 text-sm font-semibold text-white shadow-glow transition-colors hover:bg-brand-800 dark:bg-brand-600 dark:text-brand-950 dark:hover:bg-brand-500"
          >
            {initial ? "Guardar cambios" : "Agregar a la factura"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-4 py-2.5 text-sm font-medium text-ink-soft transition-colors hover:text-brand-600"
          >
            Cancelar
          </button>
          {error && (
            <p className="flex min-w-0 flex-1 basis-56 items-center gap-2 text-sm font-medium text-red-500">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </p>
          )}
          {!isDelCatalogo && (
            <GuardarEnCatalogoButton concepto={valores} validar={() => validar(valores)} onError={setError} />
          )}
        </div>
      </div>
    </Modal>
  );
}
