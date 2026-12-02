import { NextResponse, type NextRequest } from "next/server";
import {
  ACCESS_COOKIE,
  SESSION_COOKIE,
  verifyReservationAccess,
  verifySessionToken,
} from "@/lib/session";
import { reservationAccessCookieOptions } from "@/lib/sessionCookie";
import { RESERVATION_ACCESS_MAX_AGE } from "@/lib/reservation";

/**
 * 1) Porteiro do /admin: só decide "tem cookie de sessão assinado?".
 *    A autorização de verdade (papel owner/staff) acontece perto dos dados:
 *    `requireAdmin`/`requireOwner` nas páginas e `getAdminUser`/`isOwner` em
 *    cada rota de API. Middleware nunca é a única barreira (OWASP).
 *    Não existe login por `?_auth=`: o login é sempre e-mail + senha.
 *
 * 2) Link de consulta da reserva: `/reserva/<id>?t=<token>` valida o token,
 *    grava um cookie HttpOnly e remove o token da URL (não fica no histórico
 *    nem em cabeçalho Referer).
 */
const UUID_RE = /^[0-9a-f-]{36}$/i;

function withNoIndex(res: NextResponse) {
  res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  return res;
}

function reservationAccess(req: NextRequest): NextResponse | null {
  const segments = req.nextUrl.pathname.split("/").filter(Boolean);
  if (segments.length !== 2 || segments[0] !== "reserva") return null;
  const id = segments[1]!;
  const token = req.nextUrl.searchParams.get("t");
  if (!token || !UUID_RE.test(id) || !verifyReservationAccess(id, token)) return null;

  const clean = req.nextUrl.clone();
  clean.searchParams.delete("t");
  const res = NextResponse.redirect(clean);
  res.cookies.set(
    ACCESS_COOKIE,
    token,
    reservationAccessCookieOptions(req, RESERVATION_ACCESS_MAX_AGE),
  );
  res.headers.set("Referrer-Policy", "no-referrer");
  res.headers.set("Cache-Control", "no-store");
  return withNoIndex(res);
}

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // O checkout é público: o matcher "/reserva/:path*" também casa com
  // "/reserva" (zero segmentos), então liberamos explicitamente antes do
  // bloqueio do admin — senão o cliente cai no login.
  if (pathname === "/reserva" || pathname === "/reserva/") {
    const res = NextResponse.next();
    res.headers.set("Cache-Control", "no-store");
    return withNoIndex(res);
  }

  if (pathname.startsWith("/reserva/")) {
    const access = reservationAccess(req);
    if (access) return access;
    const res = NextResponse.next();
    res.headers.set("Referrer-Policy", "no-referrer");
    res.headers.set("Cache-Control", "no-store");
    return withNoIndex(res);
  }

  if (pathname === "/admin/login") {
    // Já logado? Vai direto para o painel.
    let email: string | null = null;
    try {
      email = verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value);
    } catch {
      email = null;
    }
    if (email) {
      const home = req.nextUrl.clone();
      home.pathname = "/admin";
      home.search = "";
      return withNoIndex(NextResponse.redirect(home));
    }
    return withNoIndex(NextResponse.next());
  }

  let authenticated = false;
  try {
    authenticated = !!verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value);
  } catch {
    authenticated = false;
  }

  if (!authenticated) {
    // Usa nextUrl (host público) em vez de req.url (host interno), senão o
    // usuário é redirecionado para 0.0.0.0 e a página "trava".
    const loginUrl = req.nextUrl.clone();
    loginUrl.pathname = "/admin/login";
    loginUrl.search = "";
    const res = NextResponse.redirect(loginUrl);
    res.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
    return withNoIndex(res);
  }

  return withNoIndex(NextResponse.next());
}

export const config = {
  matcher: ["/admin", "/admin/:path*", "/reserva/:path*"],
};
