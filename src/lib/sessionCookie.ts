import type { ResponseCookie } from "next/dist/compiled/@edge-runtime/cookies";
import { ACCESS_COOKIE, SESSION_COOKIE } from "@/lib/session";

/** Opções do cookie (sem name/value, que vão no `set`). */
export type SessionCookieOptions = Omit<ResponseCookie, "name" | "value">;

function requestIsHttps(req: Request) {
  const proto = req.headers.get("x-forwarded-proto");
  if (proto) return proto.split(",")[0]!.trim() === "https";
  try {
    return new URL(req.url).protocol === "https:";
  } catch {
    return process.env.NODE_ENV === "production";
  }
}

/**
 * Flags do cookie de sessão de admin.
 *
 * Em HTTPS: `SameSite=Lax` (o painel não precisa de cookie cross-site; o
 * preview em iframe deve ser aberto em nova aba pelo usuário).
 * Em HTTP (desenvolvimento local): `Lax` sem `Secure` — `None` sem `Secure`
 * é rejeitado pelos navegadores.
 */
export function sessionCookieOptions(req: Request): SessionCookieOptions {
  const https = requestIsHttps(req);
  return {
    httpOnly: true,
    path: "/",
    sameSite: "lax",
    secure: https,
  };
}

/** Remove o cookie com as mesmas flags da emissão, para valer de verdade. */
export function clearSessionCookie(req: Request): SessionCookieOptions {
  return { ...sessionCookieOptions(req), maxAge: 0 };
}

/** Cookie do link de consulta da reserva (curto, isolado do admin). */
export function reservationAccessCookieOptions(req: Request, maxAgeSeconds: number): SessionCookieOptions {
  const https = requestIsHttps(req);
  return {
    httpOnly: true,
    path: "/",
    sameSite: "lax",
    secure: https,
    maxAge: maxAgeSeconds,
  };
}

export const SESSION_COOKIE_NAME = SESSION_COOKIE;
export const RESERVATION_COOKIE_NAME = ACCESS_COOKIE;
export { requestIsHttps };
