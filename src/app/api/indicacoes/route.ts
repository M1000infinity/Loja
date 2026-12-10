import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { products, referralAccounts, referralConversions, referralRewards } from "@/db/schema";
import { jsonError, jsonNoStore, isSameOriginRequest, bodyTooLarge } from "@/lib/http";
import { checkRateLimit, hitRateLimit, rateLimitKey } from "@/lib/rateLimit";
import { createOrFindReferralAccount, getReferralDashboard, getReferralProgram } from "@/lib/referrals";

export const dynamic = "force-dynamic";
const HOUR = 60 * 60 * 1000;
const uuid = (value: string) => /^[0-9a-f-]{36}$/i.test(value);

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code") ?? "";
  if (code) {
    if (!uuid(code)) return jsonError("Código inválido.", 400);
    const dashboard = await getReferralDashboard(code);
    return dashboard ? jsonNoStore({ ok: true, dashboard }) : jsonError("Indicação não encontrada.", 404);
  }
  const program = await getReferralProgram();
  if (!process.env.DATABASE_URL) return jsonNoStore({ enabled: program.enabled, tiers: program.tiers, prizes: [], preview: true });
  const prizes = await db.select({ id: products.id, name: products.name }).from(products).where(eq(products.isActive, true)).orderBy(products.name);
  return jsonNoStore({ enabled: program.enabled, tiers: program.tiers, prizes });
}

export async function POST(req: Request) {
  if (!process.env.DATABASE_URL) return jsonError("Prévia sem banco de dados: conecte o PostgreSQL para ativar links, acompanhamento e recompensas reais.", 503);
  if (!isSameOriginRequest(req)) return jsonError("Origem não permitida.", 403);
  if (bodyTooLarge(req, 4 * 1024)) return jsonError("Requisição muito grande.", 413);
  const key = rateLimitKey(req);
  const limit = checkRateLimit("referral-account", key, 8, HOUR);
  if (limit.limited) return jsonError("Muitas tentativas. Tente novamente mais tarde.", 429);
  const body = await req.json().catch(() => null);
  const phone = typeof body?.phone === "string" ? body.phone.replace(/\D/g, "") : "";
  if (phone.length < 10 || phone.length > 13) return jsonError("Informe um WhatsApp válido com DDD.", 400);
  hitRateLimit("referral-account", key, HOUR);
  const program = await getReferralProgram();
  if (!program.enabled) return jsonError("O programa de indicações está pausado.", 403);
  const code = await createOrFindReferralAccount(phone);
  if (!code) return jsonError("Não foi possível criar seu link. Tente novamente.", 503);
  return jsonNoStore({ ok: true, code });
}
