import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { admins } from "@/db/schema";
import { homeFor, verifyPassword, type Role } from "@/lib/auth";
import { syncAdmin } from "@/lib/seed";
import { SESSION_COOKIE, SESSION_MAX_AGE, createSessionToken } from "@/lib/session";
import { sessionCookieOptions } from "@/lib/sessionCookie";
import { jsonError, jsonNoStore, isSameOriginRequest, bodyTooLarge } from "@/lib/security";
import { checkRateLimit, hitRateLimit, resetRateLimit } from "@/lib/rateLimit";
import { clientIp } from "@/lib/loginThrottle";

export const dynamic = "force-dynamic";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_PER_IP = 10;
const MAX_PER_EMAIL = 10;
/** Resposta uniforme: não revela se o e-mail existe. */
const GENERIC = "E-mail ou senha inválidos.";

export async function POST(req: Request) {
  if (!isSameOriginRequest(req))
    return jsonError("Origem não permitida.", 403);
  if (bodyTooLarge(req, 4 * 1024))
    return jsonError("Requisição muito grande.", 413);

  const body = await req.json().catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase().slice(0, 160);
  const password = String(body?.password ?? "").slice(0, 200);
  const ip = clientIp(req);

  if (!email || !password) return jsonError("Informe e-mail e senha.", 400);

  const ipLimit = checkRateLimit("login-ip", ip, MAX_PER_IP, WINDOW_MS);
  if (ipLimit.limited) {
    const res = jsonError("Muitas tentativas. Tente novamente em alguns minutos.", 429);
    res.headers.set("Retry-After", String(ipLimit.retryAfterSeconds));
    return res;
  }
  const emailLimit = checkRateLimit("login-email", email, MAX_PER_EMAIL, WINDOW_MS);
  if (emailLimit.limited) {
    const res = jsonError("Muitas tentativas. Tente novamente em alguns minutos.", 429);
    res.headers.set("Retry-After", String(emailLimit.retryAfterSeconds));
    return res;
  }

  await syncAdmin();
  const [admin] = await db.select().from(admins).where(eq(admins.email, email)).limit(1);

  // Mesmo sem admin, executa um scrypt para não vazar tempo de resposta.
  const stored = admin?.passwordHash ?? "00:00";
  const passwordOk = verifyPassword(password, stored);

  if (!admin || !passwordOk) {
    hitRateLimit("login-ip", ip, WINDOW_MS);
    hitRateLimit("login-email", email, WINDOW_MS);
    return jsonError(GENERIC, 401);
  }

  resetRateLimit("login-ip", ip);
  resetRateLimit("login-email", email);

  const role: Role = admin.role === "staff" ? "staff" : "owner";
  const token = createSessionToken(admin.email);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    ...sessionCookieOptions(req),
    maxAge: SESSION_MAX_AGE,
  });

  // O token fica APENAS no cookie HttpOnly. Nunca no JSON.
  return jsonNoStore({ ok: true, role, redirectTo: homeFor(role) });
}
