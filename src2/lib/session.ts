import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "admin_session";
export const SESSION_MAX_AGE = 60 * 60 * 8; // 8h
export const ACCESS_COOKIE = "res_access";

const DEV_SECRET = "dev-secret-troque-em-producao";

/**
 * Segredo das assinaturas. Em produção o app NÃO sobe com o segredo padrão:
 * qualquer visitante poderia forjar sessões de administrador.
 */
export function sessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && configured.length >= 32) return configured;
  if (process.env.NODE_ENV === "production")
    throw new Error(
      "SESSION_SECRET ausente ou com menos de 32 caracteres. Configure uma variável de ambiente forte (ex.: openssl rand -hex 32).",
    );
  return configured || DEV_SECRET;
}

function sign(scope: string, payload: string) {
  return createHmac("sha256", sessionSecret())
    .update(`${scope}|${payload}`)
    .digest("base64url");
}

export function createSessionToken(email: string) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE;
  const payload = Buffer.from(JSON.stringify({ email, exp })).toString("base64url");
  return `${payload}.${sign("admin-session", payload)}`;
}

export function verifySessionToken(token?: string | null): string | null {
  if (!token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  // Sessões antigas (antes do escopo "admin-session") continuam válidas:
  // o prefixo anterior era vazio. Mantemos os dois para não deslogar todos
  // durante a atualização — novos tokens usam o escopo.
  const expected = sign("admin-session", payload);
  const legacy = sign("", payload);
  const a = Buffer.from(sig);
  const valid = (expectedText: string) => {
    const b = Buffer.from(expectedText);
    return a.length === b.length && timingSafeEqual(a, b);
  };
  if (!valid(expected) && !valid(legacy)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (typeof data.email !== "string" || data.exp < Date.now() / 1000) return null;
    return data.email;
  } catch {
    return null;
  }
}

/** Token assinado para o link de consulta da reserva (não é o UUID). */
export function signReservationAccess(reservationId: string, expSeconds: number) {
  const payload = Buffer.from(
    JSON.stringify({ r: reservationId, exp: expSeconds }),
  ).toString("base64url");
  return `${payload}.${sign("reservation-access", payload)}`;
}

export function verifyReservationAccess(
  reservationId: string,
  token?: string | null,
): boolean {
  if (!token) return false;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (data.r !== reservationId) return false;
    if (typeof data.exp !== "number" || data.exp < Date.now() / 1000) return false;
    const b = Buffer.from(sign("reservation-access", payload));
    const a = Buffer.from(sig);
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/** Chave de acesso ao link: HMAC truncado do segredo — nunca o UUID exposto. */
export function reservationAccessSecret() {
  return createHmac("sha256", sessionSecret()).update("reservation-access-key").digest("base64url");
}
