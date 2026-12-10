import { eq } from "drizzle-orm";
import { db } from "@/db";
import { pushSubscriptions } from "@/db/schema";
import { isSameOriginRequest, bodyTooLarge, jsonError, jsonNoStore } from "@/lib/http";
import { checkRateLimit, hitRateLimit, rateLimitKey } from "@/lib/rateLimit";
import { pushConfiguration } from "@/lib/push";

export const dynamic = "force-dynamic";
const WINDOW = 60 * 60 * 1000;

export async function POST(req: Request) {
  if (!isSameOriginRequest(req)) return jsonError("Origem não permitida.", 403);
  if (bodyTooLarge(req, 8 * 1024)) return jsonError("Inscrição inválida.", 413);
  if (!pushConfiguration().ready) return jsonError("Notificações ainda não estão configuradas na loja.", 503);
  const key = rateLimitKey(req);
  const limit = checkRateLimit("push-subscribe", key, 10, WINDOW);
  if (limit.limited) return jsonError("Muitas tentativas. Tente mais tarde.", 429);
  const body = await req.json().catch(() => null);
  const subscription = body?.subscription;
  const endpoint = typeof subscription?.endpoint === "string" ? subscription.endpoint.trim() : "";
  const p256dh = typeof subscription?.keys?.p256dh === "string" ? subscription.keys.p256dh : "";
  const auth = typeof subscription?.keys?.auth === "string" ? subscription.keys.auth : "";
  try {
    const parsed = new URL(endpoint);
    if (parsed.protocol !== "https:" || endpoint.length > 2048 || !p256dh || p256dh.length > 256 || !auth || auth.length > 256) throw new Error();
  } catch { return jsonError("Dados do navegador inválidos.", 400); }
  hitRateLimit("push-subscribe", key, WINDOW);
  const now = new Date();
  await db.insert(pushSubscriptions).values({ endpoint, p256dh, auth, userAgent: (req.headers.get("user-agent") ?? "").slice(0, 300), createdAt: now, updatedAt: now })
    .onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: { p256dh, auth, userAgent: (req.headers.get("user-agent") ?? "").slice(0, 300), updatedAt: now } });
  return jsonNoStore({ ok: true });
}

export async function DELETE(req: Request) {
  if (!isSameOriginRequest(req)) return jsonError("Origem não permitida.", 403);
  const body = await req.json().catch(() => null);
  const endpoint = typeof body?.endpoint === "string" ? body.endpoint : "";
  if (!endpoint || endpoint.length > 2048) return jsonError("Inscrição inválida.", 400);
  await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint));
  return jsonNoStore({ ok: true });
}
