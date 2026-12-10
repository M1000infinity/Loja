import { bodyTooLarge, isSameOriginRequest, jsonError, jsonNoStore } from "@/lib/http";
import { checkRateLimit, hitRateLimit, rateLimitKey } from "@/lib/rateLimit";
import { normalizeCouponCode, validateCouponForSubtotal } from "@/lib/coupons";

export const dynamic = "force-dynamic";

const WINDOW_MS = 10 * 60 * 1000;

/**
 * Prévia do desconto no carrinho/checkout. O valor final é SEMPRE recalculado
 * no servidor durante a criação da reserva.
 */
export async function POST(req: Request) {
  if (!isSameOriginRequest(req)) return jsonError("Origem não permitida.", 403);
  if (bodyTooLarge(req, 4 * 1024)) return jsonError("Requisição muito grande.", 413);

  const key = rateLimitKey(req);
  const limit = checkRateLimit("cupom", key, 30, WINDOW_MS);
  if (limit.limited) return jsonError("Muitas tentativas. Tente mais tarde.", 429);

  const body = await req.json().catch(() => null);
  const code = normalizeCouponCode(body?.code);
  const subtotalCents = Math.floor(Number(body?.subtotalCents));
  if (!code) return jsonError("Informe o código do cupom.", 400);
  if (!Number.isFinite(subtotalCents) || subtotalCents < 0 || subtotalCents > 100_000_000)
    return jsonError("Subtotal inválido.", 400);

  hitRateLimit("cupom", key, WINDOW_MS);
  const result = await validateCouponForSubtotal(code, subtotalCents);
  if (!result.ok) return jsonNoStore({ ok: false, error: result.error }, { status: 400 });

  return jsonNoStore({
    ok: true,
    code: result.coupon.code,
    description: result.coupon.description,
    discountCents: result.discountCents,
  });
}
