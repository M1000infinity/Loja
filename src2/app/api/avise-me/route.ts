import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { notifyRequests, products } from "@/db/schema";
import { onlyDigits } from "@/lib/validation";
import { bodyTooLarge, isSameOriginRequest, jsonError, jsonNoStore } from "@/lib/security";
import { checkRateLimit, hitRateLimit, rateLimitKey } from "@/lib/rateLimit";

const WINDOW_MS = 60 * 60 * 1000;

export async function POST(req: Request) {
  if (!isSameOriginRequest(req)) return jsonError("Origem não permitida.", 403);
  if (bodyTooLarge(req, 4 * 1024)) return jsonError("Requisição muito grande.", 413);
  const key = rateLimitKey(req);
  if (checkRateLimit("avise-me", key, 10, WINDOW_MS).limited)
    return jsonError("Muitos pedidos em sequência. Tente mais tarde.", 429);

  const body = await req.json().catch(() => null);
  const wa = onlyDigits(String(body?.whatsapp ?? ""));
  if (wa.length < 10 || wa.length > 13) return jsonError("WhatsApp inválido.", 400);

  const productId = String(body?.productId ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(productId)) return jsonError("Produto inválido.", 400);

  const [p] = await db
    .select({ id: products.id })
    .from(products)
    .where(eq(products.id, productId))
    .limit(1);
  if (!p) return jsonError("Produto não encontrado.", 404);

  hitRateLimit("avise-me", key, WINDOW_MS);
  await db.insert(notifyRequests).values({ productId, whatsapp: wa });
  return jsonNoStore({ ok: true });
}
