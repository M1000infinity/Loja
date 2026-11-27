import type { ResponseCookie } from "next/dist/compiled/@edge-runtime/cookies";
import { SESSION_COOKIE } from "@/lib/session";

/** Opções do cookie (sem name/value, que vão no `set`). */
export type SessionCookieOptions = Omit<ResponseCookie, "name" | "value">;

/**
 * Flags do cookie de sessão escolhidas pelo contexto da requisição.
 *
 * Por que não é fixo: a loja costuma ser exibida dentro de um iframe
 * (preview embedada). Nesse caso o cookie é de terceiros e, com
 * `SameSite=Lax`, o navegador NÃO o envia nas requisições do iframe —
 * o login até responde ok, mas o usuário volta para a tela de login
 * sem nenhum erro aparente.
 *
 * HTTPS  -> `SameSite=None; Secure` (permitido em iframe)
 * HTTP   -> `SameSite=Lax` (None sem Secure é rejeitado pelo navegador)
 */
export function sessionCookieOptions(req: Request): SessionCookieOptions {
  const base = {
    httpOnly: true,
    path: "/",
  };
  if (requestIsHttps(req))
    return { ...base, sameSite: "none", secure: true };
  return { ...base, sameSite: "lax", secure: false };
}

export function requestIsHttps(req: Request) {
  const proto = req.headers.get("x-forwarded-proto");
  if (proto) return proto.split(",")[0].trim() === "https";
  try {
    return new URL(req.url).protocol === "https:";
  } catch {
    return false;
  }
}

/** Remove o cookie com as mesmas flags da emissão, para valer de verdade. */
export function clearSessionCookie(req: Request): SessionCookieOptions {
  return { ...sessionCookieOptions(req), maxAge: 0 };
}

export const SESSION_COOKIE_NAME = SESSION_COOKIE;
