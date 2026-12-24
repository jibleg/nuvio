"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Box, FileSpreadsheet, Pencil, Plus, Search, Wrench } from "lucide-react";
import { ImportarExcelModal } from "@/components/ui/ImportarExcelModal";
import { Modal } from "@/components/ui/Modal";
import { describirRetenciones, ETIQUETA_IVA } from "@/lib/cfdi/impuestos";
import { importarProductosAction } from "../actions";
import { COLUMNAS_PRODUCTOS } from "../importacion-columnas";
import { ProductoForm } from "./ProductoForm";
import type { ProductoListItem, TipoProducto } from "../types";

/** Hasta 4 decimales, los que admite el precio: con 2 se vería "$0.12 × 1,000 = $123.40". */
const formatoPrecio = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 4 });

const FILTROS = [
  { id: "todos", label: "Todos" },
  { id: "servicio", label: "Servicios" },
  { id: "producto", label: "Productos" },
] as const;

function coincide(producto: ProductoListItem, texto: string): boolean {
  const q = texto.trim().toLowerCase();
  if (!q) return true;
  return [producto.descripcion, producto.codigo, producto.claveProdServ].some((campo) =>
    campo?.toLowerCase().includes(q),
  );
}

export function ProductosAdmin({
  productos,
  puedeGestionar,
}: {
  productos: ProductoListItem[];
  puedeGestionar: boolean;
}) {
  const router = useRouter();
  const [filtro, setFiltro] = useState<"todos" | TipoProducto>("todos");
  const [busqueda, setBusqueda] = useState("");
  const [importando, setImportando] = useState(false);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [editando, setEditando] = useState<ProductoListItem | null>(null);

  const visibles = useMemo(
    () =>
      productos.filter((p) => (filtro === "todos" || p.tipo === filtro) && coincide(p, busqueda)),
    [productos, filtro, busqueda],
  );

  const abrir = (producto: ProductoListItem | null) => {
    setEditando(producto);
    setModalAbierto(true);
  };

  const alGuardar = () => {
    setModalAbierto(false);
    router.refresh();
  };

  return (
    <div>
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="inline-flex rounded-full border border-line bg-surface p-1 shadow-soft">
            {FILTROS.map((opcion) => (
              <button
                key={opcion.id}
                type="button"
                onClick={() => setFiltro(opcion.id)}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
                  filtro === opcion.id
                    ? "bg-brand-700 text-white dark:bg-brand-600 dark:text-brand-950"
                    : "text-ink-soft hover:text-brand-600"
                }`}
              >
                {opcion.label}
              </button>
            ))}
          </div>
          <div className="relative sm:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar descripción, código o clave…"
              className="w-full rounded-full border border-line bg-surface py-2 pl-10 pr-4 text-sm text-ink shadow-soft outline-none placeholder:text-muted focus:border-brand-400 focus:ring-4 focus:ring-brand-400/20"
            />
          </div>
        </div>
        {puedeGestionar && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setImportando(true)}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-line px-4 py-2.5 text-sm font-semibold text-ink-soft transition-colors hover:border-brand-300 hover:text-brand-700 dark:hover:text-brand-300"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Importar Excel
            </button>
            <button
              type="button"
              onClick={() => abrir(null)}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white shadow-glow transition-colors hover:bg-brand-800 dark:bg-brand-600 dark:text-brand-950 dark:hover:bg-brand-500"
            >
              <Plus className="h-4 w-4" />
              Nuevo producto o servicio
            </button>
          </div>
        )}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-line bg-surface shadow-soft">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs font-semibold uppercase tracking-wide text-muted">
              <th className="px-5 py-3">Descripción</th>
              <th className="px-5 py-3">Claves SAT</th>
              <th className="px-5 py-3 text-right">Precio</th>
              <th className="px-5 py-3">IVA</th>
              <th className="px-5 py-3">Estado</th>
              {puedeGestionar && <th className="px-5 py-3 text-right">Acciones</th>}
            </tr>
          </thead>
          <tbody>
            {visibles.map((producto) => (
              <tr key={producto.id} className="border-b border-line/60 last:border-0 hover:bg-cloud/50">
                <td className="px-5 py-3.5">
                  <div className="flex items-center gap-3">
                    <span
                      className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-white ${
                        producto.tipo === "servicio"
                          ? "bg-gradient-to-br from-brand-400 to-aurora-500"
                          : "bg-gradient-to-br from-sky-400 to-sky-600"
                      }`}
                      title={producto.tipo === "servicio" ? "Servicio" : "Producto"}
                    >
                      {producto.tipo === "servicio" ? <Wrench className="h-4 w-4" /> : <Box className="h-4 w-4" />}
                    </span>
                    <div className="min-w-0">
                      <p className="line-clamp-2 font-semibold text-ink">{producto.descripcion}</p>
                      {producto.codigo && <p className="text-xs text-muted">{producto.codigo}</p>}
                    </div>
                  </div>
                </td>
                <td className="px-5 py-3.5 text-xs text-ink-soft">
                  <p title={producto.descripcionProdServ ?? undefined}>
                    <span className="font-semibold text-ink">{producto.claveProdServ}</span> · prod/serv
                  </p>
                  <p title={producto.descripcionUnidad ?? undefined}>
                    <span className="font-semibold text-ink">{producto.claveUnidad}</span> ·{" "}
                    {producto.descripcionUnidad ?? "unidad"}
                  </p>
                </td>
                <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-ink">
                  {formatoPrecio.format(producto.precio)}
                </td>
                <td className="px-5 py-3.5 text-xs text-ink-soft">
                  {ETIQUETA_IVA[producto.iva]}
                  {describirRetenciones(producto) && (
                    <span className="block text-muted">{describirRetenciones(producto)}</span>
                  )}
                </td>
                <td className="px-5 py-3.5">
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      producto.activo ? "bg-brand-50 text-brand-700 dark:text-brand-200" : "bg-cloud text-muted"
                    }`}
                  >
                    {producto.activo ? "Activo" : "Inactivo"}
                  </span>
                </td>
                {puedeGestionar && (
                  <td className="px-5 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => abrir(producto)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-brand-300 hover:text-brand-700 dark:hover:text-brand-300"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Editar
                    </button>
                  </td>
                )}
              </tr>
            ))}
            {visibles.length === 0 && (
              <tr>
                <td colSpan={puedeGestionar ? 6 : 5} className="px-5 py-8 text-center text-sm text-muted">
                  {productos.length === 0
                    ? "Aún no tienes productos ni servicios. Agrega los que facturas con frecuencia."
                    : "Sin resultados."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal
        open={modalAbierto}
        onClose={() => setModalAbierto(false)}
        title={editando ? "Editar producto o servicio" : "Nuevo producto o servicio"}
        description={editando ? editando.descripcion : "Se usará para prellenar conceptos de factura."}
        size="lg"
        closeOnOverlayClick={false}
      >
        <ProductoForm
          key={editando ? `edit-${editando.id}` : "create"}
          mode={editando ? "edit" : "create"}
          initial={editando ?? undefined}
          onSuccess={alGuardar}
          onCancel={() => setModalAbierto(false)}
        />
      </Modal>

      {importando && (
        <ImportarExcelModal
          titulo="Importar productos y servicios"
          plantilla="plantilla-productos-servicios"
          columnas={COLUMNAS_PRODUCTOS}
          importar={importarProductosAction}
          onClose={() => setImportando(false)}
          onImportado={() => {
            setImportando(false);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
