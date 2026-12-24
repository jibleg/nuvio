"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertCircle, Loader2, Save } from "lucide-react";
import { ClaveSearchInput } from "@/components/ui/ClaveSearchInput";
import { ImpuestosFields } from "@/components/ui/ImpuestosFields";
import { IMPUESTOS_POR_DEFECTO, type ImpuestosConcepto } from "@/lib/cfdi/impuestos";
import {
  buscarClaveProdServProductoAction,
  buscarClaveUnidadProductoAction,
  createProductoAction,
  updateProductoAction,
} from "../actions";
import type { ProductoGuardado, ProductoListItem } from "../types";

const inputClass =
  "w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink outline-none transition-all placeholder:text-muted focus:border-brand-400 focus:ring-4 focus:ring-brand-400/20";
const labelClass = "mb-1.5 block text-sm font-semibold text-ink-soft";

/**
 * Schema local para feedback inmediato (valores tal como los produce el
 * DOM). El autoritativo, con transformaciones, vive en `../schemas.ts`.
 */
const clientSchema = z.object({
  tipo: z.enum(["producto", "servicio"]),
  codigo: z
    .string()
    .trim()
    .max(20, "Máximo 20 caracteres")
    .refine((v) => !/\s/.test(v), "Sin espacios"),
  descripcion: z.string().trim().min(1, "Requerido").max(1000, "Máximo 1000 caracteres"),
  idServicio: z.number().int().positive("Requerido"),
  idUnidad: z.number().int().positive("Requerido"),
  precio: z
    .string()
    .trim()
    .refine((v) => Number.isFinite(Number(v)) && Number(v) > 0, "Precio mayor a 0"),
});
type FormValues = z.infer<typeof clientSchema>;

type ClaveElegida = { clave: string; descripcion: string | null };

export function ProductoForm({
  mode,
  initial,
  onSuccess,
  onCancel,
}: {
  mode: "create" | "edit";
  initial?: ProductoListItem;
  onSuccess: (guardado: ProductoGuardado) => void;
  onCancel: () => void;
}) {
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(clientSchema),
    defaultValues: {
      tipo: initial?.tipo ?? "servicio",
      codigo: initial?.codigo ?? "",
      descripcion: initial?.descripcion ?? "",
      idServicio: initial?.idServicio ?? 0,
      idUnidad: initial?.idUnidad ?? 0,
      precio: initial ? String(initial.precio) : "",
    },
  });
  const tipo = watch("tipo");

  const [claveProdServ, setClaveProdServ] = useState<ClaveElegida>({
    clave: initial?.claveProdServ ?? "",
    descripcion: initial?.descripcionProdServ ?? null,
  });
  const [claveUnidad, setClaveUnidad] = useState<ClaveElegida>({
    clave: initial?.claveUnidad ?? "",
    descripcion: initial?.descripcionUnidad ?? null,
  });
  const [impuestos, setImpuestos] = useState<ImpuestosConcepto>(
    initial
      ? { iva: initial.iva, retencionIva: initial.retencionIva, retencionIsr: initial.retencionIsr }
      : IMPUESTOS_POR_DEFECTO,
  );
  const [activo, setActivo] = useState(initial?.activo ?? true);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const onValid = (values: FormValues) => {
    setServerError(null);
    startTransition(async () => {
      const result =
        mode === "create"
          ? await createProductoAction({ ...values, ...impuestos })
          : await updateProductoAction(initial!.id, { ...values, ...impuestos, activo });
      if ("error" in result) {
        setServerError(result.error);
        return;
      }
      onSuccess({
        ...values,
        ...impuestos,
        codigo: values.codigo.toUpperCase() || null,
        precio: Number(values.precio),
        claveProdServ: claveProdServ.clave,
        claveUnidad: claveUnidad.clave,
      });
    });
  };

  return (
    <form onSubmit={handleSubmit(onValid)} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-[auto_1fr_1fr]">
        <div>
          <span className={labelClass}>Tipo</span>
          <div className="inline-flex rounded-full border border-line bg-cloud/60 p-1">
            {(["servicio", "producto"] as const).map((opcion) => (
              <button
                key={opcion}
                type="button"
                onClick={() => setValue("tipo", opcion)}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
                  tipo === opcion
                    ? "bg-brand-700 text-white dark:bg-brand-600 dark:text-brand-950"
                    : "text-ink-soft hover:text-brand-600"
                }`}
              >
                {opcion === "servicio" ? "Servicio" : "Producto"}
              </button>
            ))}
          </div>
        </div>
        <Field label="Código (opcional)" error={errors.codigo?.message}>
          <input className={`${inputClass} uppercase`} placeholder="SKU-001" {...register("codigo")} />
        </Field>
        <Field label="Precio unitario (sin IVA)" error={errors.precio?.message}>
          <input type="number" min={0} step="0.01" className={inputClass} placeholder="0.00" {...register("precio")} />
        </Field>
      </div>

      <Field label="Descripción" error={errors.descripcion?.message}>
        <textarea
          rows={2}
          className={inputClass}
          placeholder="Lo que verá tu cliente en el CFDI"
          {...register("descripcion")}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Clave producto/servicio (SAT)" error={errors.idServicio?.message}>
          <ClaveSearchInput
            placeholder="Buscar clave o descripción…"
            valorMostrado={etiqueta(claveProdServ)}
            buscar={buscarClaveProdServProductoAction}
            onSeleccionar={(item) => {
              setValue("idServicio", item.id, { shouldValidate: true });
              setClaveProdServ({ clave: item.clave, descripcion: item.descripcion });
            }}
          />
        </Field>
        <Field label="Clave unidad (SAT)" error={errors.idUnidad?.message}>
          <ClaveSearchInput
            placeholder="Buscar unidad…"
            valorMostrado={etiqueta(claveUnidad)}
            buscar={buscarClaveUnidadProductoAction}
            onSeleccionar={(item) => {
              setValue("idUnidad", item.id, { shouldValidate: true });
              setClaveUnidad({ clave: item.clave, descripcion: item.descripcion });
            }}
          />
        </Field>
      </div>

      <ImpuestosFields valor={impuestos} onChange={setImpuestos} />
      {mode === "edit" && (
        <SwitchRow
          titulo="Activo"
          descripcion="Los inactivos no aparecen al agregar conceptos a una factura."
          isOn={activo}
          onToggle={() => setActivo(!activo)}
        />
      )}

      {serverError && (
        <p className="flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-3.5 py-2.5 text-sm font-medium text-red-500">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {serverError}
        </p>
      )}

      <div className="flex items-center gap-3 border-t border-line pt-4">
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex items-center gap-2 rounded-full bg-brand-700 px-6 py-2.5 text-sm font-semibold text-white shadow-glow transition-colors hover:bg-brand-800 disabled:opacity-70 dark:bg-brand-600 dark:text-brand-950 dark:hover:bg-brand-500"
        >
          {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {mode === "create" ? `Crear ${tipo}` : "Guardar cambios"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-full px-4 py-2.5 text-sm font-medium text-ink-soft transition-colors hover:text-brand-600"
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}

function etiqueta({ clave, descripcion }: ClaveElegida): string {
  return descripcion ? `${clave} — ${descripcion}` : clave;
}

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <div>
      {/* El error va junto a la etiqueta para que el formulario no crezca (y no salga scroll en el modal). */}
      <div className="flex items-baseline justify-between gap-2">
        <span className={labelClass}>{label}</span>
        {error && <span className="text-right text-xs font-medium text-red-500">{error}</span>}
      </div>
      {children}
    </div>
  );
}

function SwitchRow({
  titulo,
  descripcion,
  isOn,
  onToggle,
}: {
  titulo: string;
  descripcion: string;
  isOn: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-line bg-cloud/40 px-3.5 py-3">
      <div>
        <p className="text-sm font-semibold text-ink">{titulo}</p>
        <p className="text-xs text-muted">{descripcion}</p>
      </div>
      <button type="button" role="switch" aria-checked={isOn} aria-label={titulo} onClick={onToggle}>
        <span
          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${isOn ? "bg-brand-500" : "bg-line"}`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${isOn ? "translate-x-6" : "translate-x-1"}`}
          />
        </span>
      </button>
    </div>
  );
}
