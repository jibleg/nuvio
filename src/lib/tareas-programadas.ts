import { revisarCancelacionesProgramadas } from "@/features/facturacion/use-cases/revisar-cancelaciones";

const CADA_MS = 60_000;

let enCurso = false;

/** Cada minuto pregunta a la BD si a alguien ya le toca; ahí se guarda el horario y qué ya corrió hoy. */
async function tic(): Promise<void> {
  // Una revisión larga (PAC lento) no debe encimarse con la del siguiente minuto.
  if (enCurso) return;
  enCurso = true;
  try {
    await revisarCancelacionesProgramadas();
  } catch (err) {
    console.error("[tareas]", err);
  } finally {
    enCurso = false;
  }
}

export function iniciarTareasProgramadas(): void {
  setInterval(tic, CADA_MS).unref();
}
