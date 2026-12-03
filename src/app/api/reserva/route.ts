import { and, eq, gte, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { products, reservationItems, reservations } from "@/db/schema";
import { getSettings } from "@/lib/config";
import { onlyDigits, validateReservation, type ReservationInput } from "@/lib/validation";
import { signReservationAccess } from "@/lib/session";
import { RESERVATION_ACCESS_MAX_AGE } from "@/lib/reservation";
import { bodyTooLarge, isSameOriginRequest, jsonError, jsonNoStore } from "@/lib/security";
import { checkRateLimit, hitRateLimit, rateLimitKey } from "@/lib/rateLimit";

type RawItem = { productId?: unknown; variant?: unknown; quantity?: unknown };

const s = (v: unknown) => (typeof v === "string" ? v : "");
const WINDOW_MS = 60 * 60 * 1000;

export async function POST(req: Request) {
  if (!isSameOriginRequest(req)) return jsonError("Origem não permitida.", 403);
  if (bodyTooLarge(req, 64 * 1024)) return jsonError("Requisição muito grande.", 413);

  const key = rateLimitKey(req);
  const limit = checkRateLimit("reserva", key, 15, WINDOW_MS);
  if (limit.limited) {
    const res = jsonError("Muitas reservas em sequência. Tente novamente mais tarde.", 429);
    res.headers.set("Retry-After", String(limit.retryAfterSeconds));
    return res;
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return jsonError("Dados inválidos.", 400);

  const input: ReservationInput = {
    name: s(body.name),
    instagram: s(body.instagram),
    whatsapp: s(body.whatsapp),
    deliveryNote: s(body.deliveryNote).slice(0, 500),
    paymentMethod:
      body.paymentMethod === "cash"
        ? "cash"
        : body.paymentMethod === "pix"
          ? "pix"
          : ("" as "pix"),
    changeFor: s(body.changeFor),
  };

  const errors = validateReservation(input);
  if (Object.keys(errors).length > 0)
    return jsonNoStore({ error: "Dados inválidos.", errors }, { status: 400 });

  const rawItems: RawItem[] = Array.isArray(body.items) ? body.items : [];
  if (rawItems.length === 0 || rawItems.length > 50)
    return jsonError("Reserva sem itens.", 400);

  const parsed: { productId: string; variant: string | null; quantity: number }[] = [];
  for (const it of rawItems) {
    const q = Number(it.quantity);
    if (
      typeof it.productId !== "string" ||
      !/^[0-9a-f-]{36}$/i.test(it.productId) ||
      !Number.isInteger(q) ||
      q < 1 ||
      q > 99
    )
      return jsonError("Item inválido.", 400);
    parsed.push({
      productId: it.productId,
      variant:
        typeof it.variant === "string" && it.variant
          ? it.variant.slice(0, 100)
          : null,
      quantity: q,
    });
  }

  // O carrinho pode ter o mesmo produto em variantes diferentes: o estoque é
  // por produto, então as quantidades precisam ser somadas antes da baixa.
  const quantityByProduct = new Map<string, number>();
  for (const item of parsed) {
    quantityByProduct.set(
      item.productId,
      (quantityByProduct.get(item.productId) ?? 0) + item.quantity,
    );
  }

  const dbProducts = await db
    .select()
    .from(products)
    .where(inArray(products.id, [...quantityByProduct.keys()]));
  const byId = new Map(dbProducts.map((p) => [p.id, p]));

  let subtotal = 0;
  const lines: {
    productId: string;
    productName: string;
    variant: string | null;
    quantity: number;
    unitPriceCents: number;
  }[] = [];

  for (const it of parsed) {
    const p = byId.get(it.productId);
    if (!p || !p.isActive) return jsonError("Produto indisponível.", 400);
    if (p.stockStatus === "sold_out") return jsonError(`${p.name} está esgotado.`, 400);
    subtotal += p.priceCents * it.quantity;
    lines.push({
      productId: p.id,
      productName: p.name,
      variant: it.variant,
      quantity: it.quantity,
      unitPriceCents: p.priceCents,
    });
  }

  for (const [productId, quantity] of quantityByProduct) {
    const p = byId.get(productId)!;
    if (p.stockQuantity < quantity)
      return jsonError(
        p.stockQuantity > 0
          ? `Só há ${p.stockQuantity} unidade(s) de ${p.name}.`
          : `${p.name} está esgotado.`,
        400,
      );
  }

  let changeForCents: number | null = null;
  if (input.paymentMethod === "cash" && input.changeFor?.trim()) {
    const { parseMoneyToCents } = await import("@/lib/validation");
    changeForCents = parseMoneyToCents(input.changeFor);
    if (changeForCents !== null && changeForCents < subtotal)
      return jsonNoStore(
        {
          error: "Dados inválidos.",
          errors: { changeFor: "O troco deve ser maior ou igual ao total." },
        },
        { status: 400 },
      );
  }

  hitRateLimit("reserva", key, WINDOW_MS);

  const reservationId = await db.transaction(async (tx) => {
    // Baixa condicional: se duas reservas concorrentes disputarem a última
    // unidade, apenas uma consegue atualizar o estoque.
    for (const [productId, quantity] of quantityByProduct) {
      const updated = await tx
        .update(products)
        .set({ stockQuantity: sql`${products.stockQuantity} - ${quantity}` })
        .where(
          and(
            eq(products.id, productId),
            gte(products.stockQuantity, quantity),
          ),
        )
        .returning({ id: products.id });
      if (updated.length === 0) throw new Error("ESTOQUE_INDISPONIVEL");
    }

    const [r] = await tx
      .insert(reservations)
      .values({
        buyerName: input.name.trim().replace(/\s+/g, " "),
        buyerInstagram: "@" + input.instagram.trim().replace(/^@/, ""),
        buyerWhatsapp: onlyDigits(input.whatsapp),
        deliveryMethod: "to_arrange",
        deliveryNote: input.deliveryNote?.trim() || null,
        paymentMethod: input.paymentMethod,
        changeForCents,
        shippingCents: 0,
        totalCents: subtotal,
      })
      .returning({ id: reservations.id });
    await tx
      .insert(reservationItems)
      .values(lines.map((l) => ({ ...l, reservationId: r.id })));
    return r.id;
  }).catch((err: Error) => {
    if (err.message === "ESTOQUE_INDISPONIVEL") return null;
    throw err;
  });

  if (!reservationId)
    return jsonError("Um dos produtos acabou de esgotar. Revise o carrinho.", 409);

  const exp = Math.floor(Date.now() / 1000) + RESERVATION_ACCESS_MAX_AGE;
  const access = signReservationAccess(reservationId, exp);

  return jsonNoStore({
    reservationId,
    access,
    accessExpiresAt: exp,
    url: `/reserva/${reservationId}?t=${encodeURIComponent(access)}`,
    payment: { automatic: false, status: null },
  });
}
