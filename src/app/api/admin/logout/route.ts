import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/session";
import { clearSessionCookie } from "@/lib/sessionCookie";


export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  // Logout não exige CSRF: o pior caso de um ataque é deslogar a própria
  // vítima. Exigir token aqui faria um token velho de aba antiga travar
  // o "Sair", o que incomoda muito mais do que protege.
  const store = await cookies();
  store.set(SESSION_COOKIE, "", clearSessionCookie(req));
  // 303 garante que o navegador troque o POST por GET no destino.
  return NextResponse.redirect(new URL("/admin/login", req.url), 303);
}
