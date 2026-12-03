import { cookies } from "next/headers";
import { createHmac, timingSafeEqual } from "node:crypto";
import { SESSION_COOKIE, sessionSecret } from "@/lib/session";

function secret() {
  return sessionSecret();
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
  if (token) return csrfFor(token);
  // Sem sessão não há token: a página de login não usa formulário protegido.
  return "";
}

function cookieToken(req: Request): string | null {
  const raw = req.headers.get("cookie") ?? "";
  const match = raw.match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([^;]+)`));
  return match ? decodeURIComponent(match[1]!) : null;
}

export async function verifyCsrf(req: Request, fd: FormData): Promise<boolean> {
  const submitted = String(fd.get("csrf") ?? "");
  const token = cookieToken(req);
  // Sem sessão não existe CSRF possível (não há autoridade a sequestrar).
  if (!token) return true;
  if (!submitted) return false;
  const expected = csrfFor(token);
  const a = Buffer.from(submitted);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
