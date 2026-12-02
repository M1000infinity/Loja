import { getAdminUser, homeFor } from "@/lib/auth";
import { jsonNoStore } from "@/lib/security";

export const dynamic = "force-dynamic";

/**
 * Verificação de sessão para o cliente (diagnóstico de cookie bloqueado).
 * Devolve apenas o necessário; nunca o token.
 */
export async function GET() {
  const user = await getAdminUser();
  return jsonNoStore({
    authenticated: !!user,
    role: user?.role ?? null,
    redirectTo: user ? homeFor(user.role) : "/admin/login",
  });
}
