"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Visible al montar y se oculta tras `ms` sin interacción. Mientras el puntero
 * o el foco estén dentro (`retener`) no corre el plazo; al salir (`soltar`)
 * vuelve a empezar.
 */
export function useAutoOcultar(ms: number) {
  const [visible, setVisible] = useState(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelar = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  const soltar = useCallback(() => {
    cancelar();
    timer.current = setTimeout(() => setVisible(false), ms);
  }, [cancelar, ms]);

  const retener = useCallback(() => {
    cancelar();
    setVisible(true);
  }, [cancelar]);

  useEffect(() => {
    soltar();
    return cancelar;
  }, [soltar, cancelar]);

  return { visible, retener, soltar };
}
