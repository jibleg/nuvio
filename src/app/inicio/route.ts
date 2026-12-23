import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ROUTES } from "@/config/routes";
import { getModulo } from "@/config/modules";
import { getCurrentSessionContext } from "@/features/auth";
import { ULTIMO_MODULO_COOKIE, leerUltimoModulo } from "@/lib/auth/ultimo-modulo";

/**
 * Destino tras iniciar sesión: el último módulo que usó el operador, si aún
 * tiene acceso y está disponible; si no hay memoria, el portal de módulos.
 * Es un route handler (no una página) para redirigir sin pintar ningún marco.
 */
export async function GET() {
  const session = await getCurrentSessionContext();
  if (!session) redirect(ROUTES.login);

  const store = await cookies();
  const clave = leerUltimoModulo(store.get(ULTIMO_MODULO_COOKIE)?.value, session.usuario.id);
  const modulo = clave ? getModulo(clave) : undefined;

  if (modulo?.disponible && session.modulos.includes(modulo.key)) {
    redirect(modulo.homeHref);
  }
  redirect(ROUTES.dashboard);
}
