import { NextResponse } from "next/server";

/** Base pública da requisição, respeitando os cabeçalhos do proxy. */
export function requestBaseUrl(req: Request): string {
  const h = req.headers;
  const proto =
    h.get("x-forwarded-proto")?.split(",")[0]!.trim() ||
    (() => {
      try {
        return new URL(req.url).protocol.replace(":", "");
      } catch {
        return "http";
      }
    })();
  const host =
    h.get("x-forwarded-host")?.split(",")[0]!.trim() ||
    h.get("host")?.trim() ||
    (() => {
      try {
        return new URL(req.url).host;
      } catch {
        return "localhost:3000";
      }
    })();
  return `${proto}://${host}`;
}

/** Redirect 303 para um caminho interno, sempre no host público. */
export function redirectTo(req: Request, path: string) {
  const res = NextResponse.redirect(new URL(path, requestBaseUrl(req)), 303);
  res.headers.set("Cache-Control", "no-store");
  return res;
}

/** Redirect com mensagem de erro na query string. */
export function redirectWithError(req: Request, path: string, error: string) {
  const url = new URL(path, requestBaseUrl(req));
  url.searchParams.set("error", error);
  return redirectTo(req, `${url.pathname}${url.search}`);
}

/** Redirect com mensagem de sucesso na query string. */
export function redirectWithSuccess(req: Request, path: string, message: string) {
  const url = new URL(path, requestBaseUrl(req));
  url.searchParams.set("ok", message);
  return redirectTo(req, `${url.pathname}${url.search}`);
}
