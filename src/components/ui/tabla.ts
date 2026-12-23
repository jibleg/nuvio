/**
 * Clases compartidas por las tablas de administración (contactos, sucursales,
 * usuarios). El contenedor hace scroll horizontal en vez de recortar, y la
 * columna "Acciones" queda fija al borde derecho para que Editar siempre esté
 * a la vista; su fondo es opaco para que no se transparente lo que pasa por
 * debajo al desplazar.
 */
export const TABLA_CONTENEDOR_CLASS = "overflow-x-auto rounded-2xl border border-line bg-surface shadow-soft";
export const CELDA_ACCIONES_FIJA_CLASS =
  "sticky right-0 bg-surface px-5 text-right shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.12)] group-hover:bg-cloud";
