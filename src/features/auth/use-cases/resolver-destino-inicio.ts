import { cookies } from "next/headers";
import { getModulo } from "@/config/modules";
import { ROUTES } from "@/config/routes";
import { ULTIMO_MODULO_COOKIE, leerUltimoModulo } from "@/lib/auth/ultimo-modulo";

/**
 * A dónde entra el operador al iniciar sesión: el último módulo que usó, si aún
 * tiene acceso y está disponible; sin memoria, el portal de módulos.
 *
 * Se resuelve aquí y se redirige directo a una página. No pasar por un route
 * handler intermedio: al redirigir desde un Server Action, Next pide el destino
 * por dentro con encabezados RSC, y la segunda redirección de un route handler
 * sale al dominio público sin la cookie de sesión recién creada → caía en /login.
 */
export async function resolverDestinoInicio(usuarioId: number, modulos: string[]): Promise<string> {
  const store = await cookies();
  const clave = leerUltimoModulo(store.get(ULTIMO_MODULO_COOKIE)?.value, usuarioId);
  const modulo = clave ? getModulo(clave) : undefined;
  return modulo?.disponible && modulos.includes(modulo.key) ? modulo.homeHref : ROUTES.dashboard;
}
