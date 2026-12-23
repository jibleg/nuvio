import { redirect } from "next/navigation";
import { LoginScreen, getCurrentSessionContext } from "@/features/auth";
import { resolverDestinoInicio } from "@/features/auth/use-cases/resolver-destino-inicio";

export const metadata = {
  title: "Acceso",
};

export default async function LoginPage() {
  const session = await getCurrentSessionContext();
  if (session) redirect(await resolverDestinoInicio(session.usuario.id, session.modulos));

  return <LoginScreen />;
}
