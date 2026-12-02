import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

/**
 * Utilidades de segurança compartilhadas pelas rotas do servidor.
 * Nada aqui pode ser importado por componentes client.
 */

/** Resposta JSON que nunca deve ser cacheada pelo navegador/CDN. */
export function jsonNoStore(data: unknown, init?: ResponseInit) {
  const res = NextResponse.json(data, init);
  res.headers.set("Cache-Control", "no-store, max-age=0");
  res.headers.set("Pragma", "no-cache");
  return res;
}

export function jsonError(message: string, status = 400, extra?: Record<string, unknown>) {
  return jsonNoStore({ error: message, ...extra }, { status });
}

/** Comparação de strings em tempo constante (evita vazar tamanho/prefixo). */
export function safeEqual(a: string, b: string) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

/**
 * Hosts aceitos para uma requisição. Em produção o app roda atrás do proxy da
 * Railway (x-forwarded-host); no preview, atrás do proxy do ambiente.
 */
function allowedHosts(req: Request): Set<string> {
  const hosts = new Set<string>();
  const add = (value: string | null) => {
    for (const part of (value ?? "").split(",")) {
      const host = part.trim().toLowerCase();
      if (host) hosts.add(host);
    }
  };
  add(req.headers.get("host"));
  add(req.headers.get("x-forwarded-host"));
  try {
    hosts.add(new URL(req.url).host.toLowerCase());
  } catch {
    /* url relativa */
  }
  return hosts;
}

/**
 * Verifica se a requisição veio do próprio site (defesa extra de CSRF).
 * Browsers modernos enviam `Origin` em POST; quando ausente, cai para
 * `Sec-Fetch-Site` e, por último, `Referer`.
 */
export function isSameOriginRequest(req: Request): boolean {
  const hosts = allowedHosts(req);
  const origin = req.headers.get("origin");
  if (origin) {
    try {
      return hosts.has(new URL(origin).host.toLowerCase());
    } catch {
      return false;
    }
  }

  const fetchSite = req.headers.get("sec-fetch-site");
  if (fetchSite) return fetchSite === "same-origin" || fetchSite === "none";

  const referer = req.headers.get("referer");
  if (referer) {
    try {
      return hosts.has(new URL(referer).host.toLowerCase());
    } catch {
      return false;
    }
  }
  // Sem nenhum sinal de origem: recusa em produção (fail closed).
  return process.env.NODE_ENV !== "production";
}

/** IP do cliente atrás do proxy (Railway/preview). */
export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]!.trim();
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

/** Caminho interno seguro ("/algo"), sem "//" nem caracteres de controle. */
export function safeInternalPath(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const path = value.trim();
  if (!path.startsWith("/") || path.startsWith("//")) return null;
  if (/[\u0000-\u001f\u007f\\]/.test(path)) return null;
  if (path.length > 500) return null;
  return path;
}

/**
 * URL aceita em campos administráveis (banner, foto, vídeo):
 * caminho interno (ex.: /api/media/<uuid>) ou https absoluto.
 * Bloqueia javascript:, data:, file: e http inseguro.
 */
export function safePublicUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const raw = value.trim();
  if (!raw || raw.length > 1000) return null;
  if (raw.startsWith("/")) return /^\/[^\s\\]*$/.test(raw) ? raw : null;
  try {
    const url = new URL(raw);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

/** Texto de uma linha, sem controles, com limite de tamanho. */
export function cleanText(value: unknown, max = 200): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

/** Texto multilinha (descrições), preserva quebras, limita tamanho. */
export function cleanMultiline(value: unknown, max = 5000): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/\r\n/g, "\n")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .slice(0, max)
    .trim();
}

/** Rejeita corpos grandes antes de parsear (proteção contra abuso). */
export function bodyTooLarge(req: Request, maxBytes: number): boolean {
  const len = Number(req.headers.get("content-length") ?? "0");
  return Number.isFinite(len) && len > maxBytes;
}
