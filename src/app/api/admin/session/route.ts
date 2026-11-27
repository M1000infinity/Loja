import { NextResponse } from "next/server";
import { getAdminEmail } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * Verificação de sessão para o cliente. Serve para diagnosticar o caso
 * clássico de "loguei mas voltei para o login": o cookie foi emitido mas
 * o navegador não o reenvia (iframe com cookie de terceiros bloqueado).
 */
export async function GET() {
  const email = await getAdminEmail();
  return NextResponse.json({ authenticated: !!email, email });
}
