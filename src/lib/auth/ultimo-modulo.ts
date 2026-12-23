/**
 * Memoria del último módulo usado, para entrar directo a él al iniciar sesión.
 * Vive en una cookie del navegador (no es dato sensible: solo una clave de
 * módulo) y se firma con el id del usuario para que, en un equipo compartido,
 * una persona no herede el módulo de otra. Módulo puro: lo usan el cliente
 * (escritura) y el servidor (lectura).
 */
export const ULTIMO_MODULO_COOKIE = "nuvio_ultimo_modulo";

/** Un año: la preferencia sobrevive a cerrar sesión. */
export const ULTIMO_MODULO_MAX_AGE = 60 * 60 * 24 * 365;

export function codificarUltimoModulo(usuarioId: number, modulo: string): string {
  return `${usuarioId}.${modulo}`;
}

/** La clave del módulo si la cookie es de este usuario; si no, `null`. */
export function leerUltimoModulo(valor: string | undefined, usuarioId: number): string | null {
  if (!valor) return null;
  const [id, modulo] = valor.split(".");
  return id === String(usuarioId) && modulo ? modulo : null;
}
