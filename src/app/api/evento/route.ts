import { bodyTooLarge, isSameOriginRequest, jsonError, jsonNoStore } from "@/lib/http";
import { checkRateLimit, hitRateLimit, rateLimitKey } from "@/lib/rateLimit";
import { STORE_EVENT_TYPES, trackServerEvent, type StoreEventType } from "@/lib/analytics";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!isSameOriginRequest(req)) return jsonError("Origem não permitida.", 403);
  if (bodyTooLarge(req, 2 * 1024)) return jsonError("Requisição muito grande.", 413);

  const key = rateLimitKey(req);
  if (checkRateLimit("evento", key, 240, 10 * 60 * 1000).limited)
    return jsonNoStore({ ok: true });

  const body = await req.json().catch(() => null);
  const type = String(body?.type ?? "") as StoreEventType;
  if (!STORE_EVENT_TYPES.includes(type) || type === "reservation_created")
    return jsonError("Evento inválido.", 400);

  const productId = typeof body?.productId === "string" ? body.productId : null;
  if (productId && !/^[0-9a-f-]{36}$/i.test(productId))
    return jsonError("Produto inválido.", 400);

  hitRateLimit("evento", key, 10 * 60 * 1000);
  await trackServerEvent(type, { productId });
  return jsonNoStore({ ok: true });
}
