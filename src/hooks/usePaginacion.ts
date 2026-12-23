"use client";

import { useState } from "react";

/**
 * Paginación en cliente de una lista ya cargada. Cuando cambia la lista
 * (otra búsqueda o filtro produce un arreglo nuevo) vuelve a la página 1, sin
 * efecto: la página guardada solo vale para la lista con la que se eligió.
 */
export function usePaginacion<T>(items: T[], tamanos: readonly number[]) {
  const [tamano, setTamanoState] = useState(tamanos[0]);
  const [estado, setEstado] = useState({ pagina: 1, items });

  const totalPaginas = Math.max(1, Math.ceil(items.length / tamano));
  const guardada = estado.items === items ? estado.pagina : 1;
  const pagina = Math.min(guardada, totalPaginas);
  const inicio = (pagina - 1) * tamano;

  return {
    pagina,
    tamano,
    totalPaginas,
    total: items.length,
    desde: items.length === 0 ? 0 : inicio + 1,
    hasta: Math.min(inicio + tamano, items.length),
    visibles: items.slice(inicio, inicio + tamano),
    /** Solo hace falta si hay más elementos que el tamaño de página más chico. */
    aplica: items.length > Math.min(...tamanos),
    tamanos,
    irA: (nueva: number) => setEstado({ pagina: Math.min(Math.max(1, nueva), totalPaginas), items }),
    setTamano: (nuevo: number) => {
      setTamanoState(nuevo);
      setEstado({ pagina: 1, items });
    },
  };
}

export type Paginacion<T> = ReturnType<typeof usePaginacion<T>>;
