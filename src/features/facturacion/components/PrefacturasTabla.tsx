"use client";

import Link from "next/link";
import { FileDown, Pencil, Stamp, Trash2 } from "lucide-react";
import { ROUTES } from "@/config/routes";
import type { FacturaListItem } from "../types";

const formatoMoneda = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

const checkboxClass = "h-4 w-4 cursor-pointer rounded border-line accent-brand-600";
const accionClass =
  "grid h-8 w-8 place-items-center rounded-full border border-line text-ink-soft transition-colors hover:border-brand-300 hover:text-brand-700 dark:hover:text-brand-300";

/** Prefacturas (borradores sin timbrar) con selección múltiple para timbrado en lote. */
export function PrefacturasTabla({
  prefacturas,
  seleccion,
  onSeleccion,
  onTimbrar,
  onEliminar,
}: {
  prefacturas: FacturaListItem[];
  seleccion: Set<number>;
  onSeleccion: (seleccion: Set<number>) => void;
  onTimbrar: (prefactura: FacturaListItem) => void;
  onEliminar: (prefactura: FacturaListItem) => void;
}) {
  const isTodasSeleccionadas = prefacturas.length > 0 && prefacturas.every((f) => seleccion.has(f.id));

  const alternarTodas = () => {
    const siguiente = new Set(seleccion);
    for (const f of prefacturas) {
      if (isTodasSeleccionadas) siguiente.delete(f.id);
      else siguiente.add(f.id);
    }
    onSeleccion(siguiente);
  };

  const alternar = (id: number) => {
    const siguiente = new Set(seleccion);
    if (siguiente.has(id)) siguiente.delete(id);
    else siguiente.add(id);
    onSeleccion(siguiente);
  };

  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-surface shadow-soft">
      <table className="w-full min-w-[720px] text-sm">
        <thead>
          <tr className="border-b border-line text-left text-xs font-semibold uppercase tracking-wide text-muted">
            <th className="w-10 py-3 pl-5">
              <input
                type="checkbox"
                aria-label="Seleccionar todas"
                className={checkboxClass}
                checked={isTodasSeleccionadas}
                onChange={alternarTodas}
              />
            </th>
            <th className="px-4 py-3">Prefactura</th>
            <th className="px-4 py-3">Cliente</th>
            <th className="px-4 py-3">Emisor</th>
            <th className="px-4 py-3 text-right">Total</th>
            <th className="px-5 py-3 text-right">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {prefacturas.map((f) => (
            <tr
              key={f.id}
              className={`border-b border-line/60 last:border-0 ${seleccion.has(f.id) ? "bg-brand-500/5" : "hover:bg-cloud/50"}`}
            >
              <td className="py-3 pl-5">
                <input
                  type="checkbox"
                  aria-label={`Seleccionar prefactura ${f.id}`}
                  className={checkboxClass}
                  checked={seleccion.has(f.id)}
                  onChange={() => alternar(f.id)}
                />
              </td>
              <td className="px-4 py-3">
                <Link
                  href={`${ROUTES.facturacion}/${f.id}`}
                  className="font-semibold text-ink hover:text-brand-700 dark:hover:text-brand-300"
                >
                  #{f.id}
                </Link>
              </td>
              <td className="px-4 py-3">
                <p className="font-medium text-ink">{f.receptorNombre ?? "—"}</p>
                {f.receptorRfc && <p className="text-xs text-muted">{f.receptorRfc}</p>}
              </td>
              <td className="px-4 py-3 text-ink-soft">{f.emisorNombre ?? "—"}</td>
              <td className="px-4 py-3 text-right font-semibold tabular-nums text-ink">
                {f.total ? formatoMoneda.format(Number(f.total)) : "—"}
              </td>
              <td className="px-5 py-3">
                <div className="flex items-center justify-end gap-1.5">
                  <Link href={`${ROUTES.facturacion}/${f.id}`} className={accionClass} title="Editar" aria-label="Editar">
                    <Pencil className="h-3.5 w-3.5" />
                  </Link>
                  <a
                    href={`${ROUTES.facturacion}/${f.id}/pdf`}
                    download
                    className={accionClass}
                    title="Vista previa en PDF"
                    aria-label="Descargar PDF"
                  >
                    <FileDown className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => onEliminar(f)}
                    className={`${accionClass} hover:!border-red-300 hover:!text-red-600`}
                    title="Eliminar"
                    aria-label="Eliminar"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onTimbrar(f)}
                    className="ml-1 inline-flex items-center gap-1.5 rounded-full bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-brand-800 dark:bg-brand-600 dark:text-brand-950 dark:hover:bg-brand-500"
                  >
                    <Stamp className="h-3.5 w-3.5" />
                    Timbrar
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
