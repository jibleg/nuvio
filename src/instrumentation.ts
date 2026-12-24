/**
 * Arranque del servidor. Aquí viven las tareas programadas: producción es un
 * solo proceso permanente (PM2), así que un temporizador interno basta y el
 * horario se configura desde la app, sin tocar el crontab del servidor.
 *
 * Solo en producción: en desarrollo consultaría al PAC cada vez que alguien
 * levanta `next dev`.
 *
 * El import va dentro del `if` a propósito: con un `return` anticipado, webpack
 * lo empaqueta también para el runtime edge y `next dev` falla.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    if (process.env.NODE_ENV !== "production" || process.env.NEXT_PHASE === "phase-production-build") return;

    const { iniciarTareasProgramadas } = await import("@/lib/tareas-programadas");
    iniciarTareasProgramadas();
  }
}
