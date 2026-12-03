import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/session";
import { clearSessionCookie } from "@/lib/sessionCookie";
import { redirectTo } from "@/lib/adminUrl";
import { isSameOriginRequest } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  // Logout não exige CSRF: o pior caso de um ataque é deslogar a própria
  // vítima. Ainda assim, recusa POST de outro site em produção.
  if (!isSameOriginRequest(req)) return redirectTo(req, "/admin");
  const store = await cookies();
  store.set(SESSION_COOKIE, "", clearSessionCookie(req));
  // 303 garante que o navegador troque o POST por GET no destino.
  return redirectTo(req, "/admin/login");
}
