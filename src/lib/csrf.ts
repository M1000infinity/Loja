import { cookies } from "next/headers";
import { createHmac, timingSafeEqual } from "node:crypto";
import { SESSION_COOKIE } from "@/lib/session";

function secret() {
  return process.env.SESSION_SECRET || "dev-secret-troque-em-producao";
}

/**
 * Token CSRF vinculado à sessão: derivado do cookie de sessão por HMAC.
 * Um site atacante não consegue ler a página, então não consegue forjar o
 * valor. Não depende de SameSite nem de como o proxy trata Origin/Host.
 */
export function csrfFor(sessionToken: string) {
  return createHmac("sha256", secret())
    .update(`${sessionToken}|csrf`)
    .digest("base64url")
    .slice(0, 32);
}

export async function getCsrfToken(): Promise<string> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  return token ? csrfFor(token) : "";
}

function cookieToken(req: Request): string | null {
  const raw = req.headers.get("cookie") ?? "";
  const match = raw.match(new RegExp(`${SESSION_COOKIE}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export async function verifyCsrf(req: Request, fd: FormData): Promise<boolean> {
  const submitted = String(fd.get("csrf") ?? "");
  const token = cookieToken(req);
  if (!submitted || !token) return false;
  const expected = csrfFor(token);
  const a = Buffer.from(submitted);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
