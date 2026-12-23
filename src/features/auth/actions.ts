"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ROUTES } from "@/config/routes";
import {
  clearSessionCookie,
  readSessionCookie,
  setSessionCookie,
} from "@/lib/auth/session-cookie";
import { hashSessionToken } from "@/lib/auth/tokens";
import { usuarioTieneAccesoAEmpresa } from "@/features/empresas";
import { findModuloKeysByCliente, findModuloKeysByUsuario } from "@/features/modulos";
import { getCurrentTenant } from "@/features/tenant";
import { loginSchema, type LoginInput } from "./schemas";
import { authenticateUser } from "./use-cases/authenticate-user";
import { startSession } from "./use-cases/start-session";
import { resolverDestinoInicio } from "./use-cases/resolver-destino-inicio";
import {
  actualizarEmpresaActiva,
  findSesionVigenteConUsuario,
  revocarSesion,
} from "./repositories/sesiones-repository";

/**
 * El destino se devuelve en vez de `redirect()`: tras un Server Action, Next
 * pide la página destino por dentro contra el origen interno del servidor
 * (`localhost`/`127.0.0.1`), sin el subdominio del tenant, así que la sesión
 * recién creada no valida y el navegador recibía otra vez /login. El
 * formulario navega con el dominio y las cookies reales del navegador.
 */
export type LoginActionResult = { error: string } | { destino: string };

export async function loginAction(input: LoginInput): Promise<LoginActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return { error: "Datos inválidos." };

  const tenant = await getCurrentTenant();
  if (!tenant) {
    return {
      error:
        "No se pudo identificar tu organización. Ingresa desde el subdominio de tu cuenta.",
    };
  }

  const result = await authenticateUser(
    parsed.data.email,
    parsed.data.password,
    tenant.id,
  );
  if (!result.ok) {
    if (result.reason === "inactive") return { error: "Usuario inactivo." };
    if (result.reason === "must_reset") {
      return {
        error:
          "Tu contraseña necesita restablecerse. Contacta al administrador.",
      };
    }
    return { error: "Correo o contraseña incorrectos." };
  }

  const requestHeaders = await headers();
  const token = await startSession(result.usuarioId, tenant.id, {
    ip: requestHeaders.get("x-forwarded-for"),
    userAgent: requestHeaders.get("user-agent"),
  });
  await setSessionCookie(token);

  // Mismo criterio que la sesión: módulos del usuario que el cliente tenga licenciados.
  const [modulosUsuario, modulosCliente] = await Promise.all([
    findModuloKeysByUsuario(result.usuarioId),
    findModuloKeysByCliente(tenant.id),
  ]);
  const modulos = modulosUsuario.filter((key) => modulosCliente.includes(key));
  return { destino: await resolverDestinoInicio(result.usuarioId, modulos) };
}

export async function logoutAction(): Promise<void> {
  const token = await readSessionCookie();
  if (token) await revocarSesion(hashSessionToken(token));
  await clearSessionCookie();
  redirect(ROUTES.login);
}

export async function switchEmpresaAction(idEmpresa: number): Promise<void> {
  const token = await readSessionCookie();
  if (!token) redirect(ROUTES.login);

  const tokenHash = hashSessionToken(token);
  const found = await findSesionVigenteConUsuario(tokenHash);
  if (!found) redirect(ROUTES.login);

  const tieneAcceso = await usuarioTieneAccesoAEmpresa(
    found.usuario.id,
    idEmpresa,
  );
  if (!tieneAcceso) return;

  await actualizarEmpresaActiva(tokenHash, idEmpresa);
  revalidatePath(ROUTES.dashboard, "layout");
}
