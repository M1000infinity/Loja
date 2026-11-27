import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { admins } from "@/db/schema";
import { verifyPassword } from "@/lib/auth";
import { syncAdmin } from "@/lib/seed";
import { SESSION_COOKIE, SESSION_MAX_AGE, createSessionToken } from "@/lib/session";
import { sessionCookieOptions } from "@/lib/sessionCookie";
import { clearFailures, clientIp, isRateLimited, recordFailure } from "@/lib/loginThrottle";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase();
  const password = String(body?.password ?? "");
  const ip = clientIp(req);

  if (!email || !password)
    return NextResponse.json(
      { error: "Informe e-mail e senha." },
      { status: 400 },
    );

  if (isRateLimited(ip))
    return NextResponse.json(
      { error: "Muitas tentativas. Tente novamente em alguns minutos." },
      { status: 429 },
    );

  await syncAdmin();
  const [admin] = await db
    .select()
    .from(admins)
    .where(eq(admins.email, email))
    .limit(1);

  if (!admin || !verifyPassword(password, admin.passwordHash)) {
    recordFailure(ip);
    return NextResponse.json(
      { error: "Credenciais inválidas." },
      { status: 401 },
    );
  }

  clearFailures(ip);

  const token = createSessionToken(admin.email);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    ...sessionCookieOptions(req),
    maxAge: SESSION_MAX_AGE,
  });

  return NextResponse.json({ ok: true, token });
}
