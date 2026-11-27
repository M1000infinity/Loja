import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session";
import { sessionCookieOptions } from "@/lib/sessionCookie";
import { SESSION_MAX_AGE } from "@/lib/session";

const DEV_AUTH_DISABLED = process.env.NODE_ENV !== "production";

export function proxy(req: NextRequest) {
  // Em desenvolvimento o painel fica aberto para facilitar testes/edições.
  if (DEV_AUTH_DISABLED) {
    const res = NextResponse.next();
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  }

  const { pathname } = req.nextUrl;
  const isLogin = pathname === "/admin/login";

  const urlToken = req.nextUrl.searchParams.get("_auth");
  if (urlToken && verifySessionToken(urlToken)) {
    const clean = req.nextUrl.clone();
    clean.searchParams.delete("_auth");
    const res = NextResponse.redirect(clean);
    res.cookies.set(SESSION_COOKIE, urlToken, {
      ...sessionCookieOptions(req),
      httpOnly: true,
      path: "/",
      maxAge: SESSION_MAX_AGE,
    });
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  }

  const email = verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value);

  if (!isLogin && !email) {
    const res = NextResponse.redirect(new URL("/admin/login", req.url));
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  }

  const res = NextResponse.next();
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return res;
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
