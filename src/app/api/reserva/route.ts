import { and, eq, gte, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { coupons, products, reservationItems, reservations } from "@/db/schema";
import { getSettings } from "@/lib/config";
import { onlyDigits, parseMoneyToCents, validateReservation, type ReservationInput } from "@/lib/validation";
import { normalizeCouponCode, validateCouponForSubtotal } from "@/lib/coupons";
import { signReservationAccess } from "@/lib/session";
import { RESERVATION_ACCESS_MAX_AGE } from "@/lib/reservation";
import { bodyTooLarge, isSameOriginRequest, jsonError, jsonNoStore } from "@/lib/http";
import { checkRateLimit, hitRateLimit, rateLimitKey } from "@/lib/rateLimit";
import { trackServerEvent } from "@/lib/analytics";
import { requestBaseUrl } from "@/lib/adminUrl";
import { regionById } from "@/lib/ibiruba";
import { attachReferralToReservation } from "@/lib/referrals";
import {
  createAutomaticPixForReservation,
  isAutomaticPixAvailable,
} from "@/lib/payments";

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
    deliveryMethod: body.deliveryMethod === "standard" ? "standard" : "to_arrange",
    deliveryRegion: s(body.deliveryRegion).slice(0, 40) || "sede",
    city: s(body.city).trim().slice(0, 100),
    uf: s(body.uf).trim().toUpperCase().slice(0, 2),
    cep: s(body.cep).replace(/\D/g, "").slice(0, 8),
    deliveryNote: s(body.deliveryNote).slice(0, 500),
    neighborhood: s(body.neighborhood).slice(0, 100),
    address: s(body.address).slice(0, 200),
    number: s(body.number).slice(0, 30),
    complement: s(body.complement).slice(0, 100),
    reference: s(body.reference).slice(0, 200),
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

  // Frete grátis: o checkout nunca acrescenta taxa.
  const { delivery } = getSettings();
  const shippingCents = 0;
  // O CEP de referência é escolhido apenas entre as regiões conhecidas de
  // Ibirubá; não aceitamos CEP arbitrário vindo do navegador.
  const deliveryRegion = regionById(input.deliveryRegion);
  const deliveryCep =
    input.deliveryMethod === "standard"
      ? deliveryRegion.cep.replace(/\D/g, "")
      : null;

  // Cupom: o código vem do cliente, mas o desconto é SEMPRE recalculado aqui.
  const couponCode = normalizeCouponCode(body.couponCode);
  let couponId: string | null = null;
  let appliedCouponCode: string | null = null;
  let discountCents = 0;
  if (couponCode) {
    const result = await validateCouponForSubtotal(couponCode, subtotal);
    if (!result.ok) return jsonError(result.error, 400);
    couponId = result.coupon.id;
    appliedCouponCode = result.coupon.code;
    discountCents = result.discountCents;
  }
  const total = Math.max(0, subtotal - discountCents) + shippingCents;

  let changeForCents: number | null = null;
  if (input.paymentMethod === "cash" && input.changeFor?.trim()) {
    const { parseMoneyToCents } = await import("@/lib/validation");
    changeForCents = parseMoneyToCents(input.changeFor);
    if (changeForCents !== null && changeForCents < total)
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
    // Cupom: incrementa o uso de forma atômica, respeitando o limite.
    if (couponId) {
      const used = await tx
        .update(coupons)
        .set({ usedCount: sql`${coupons.usedCount} + 1` })
        .where(
          and(
            eq(coupons.id, couponId),
            sql`(${coupons.maxUses} is null or ${coupons.usedCount} < ${coupons.maxUses})`,
          ),
        )
        .returning({ id: coupons.id });
      if (used.length === 0) throw new Error("CUPOM_INDISPONIVEL");
    }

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
        deliveryMethod: input.deliveryMethod,
        deliveryNote:
          input.deliveryMethod === "to_arrange"
            ? input.deliveryNote?.trim() || null
            : null,
        cep: input.deliveryMethod === "standard" && input.cep && /^\d{8}$/.test(input.cep) ? input.cep : deliveryCep,
        address:
          input.deliveryMethod === "standard" ? input.address?.trim() || null : null,
        number:
          input.deliveryMethod === "standard" ? input.number?.trim() || null : null,
        complement:
          input.deliveryMethod === "standard"
            ? input.complement?.trim() || null
            : null,
        neighborhood:
          input.deliveryMethod === "standard"
            ? input.neighborhood?.trim() || null
            : null,
        city: input.deliveryMethod === "standard" ? input.city || delivery.city : null,
        uf: input.deliveryMethod === "standard" ? input.uf || delivery.uf : null,
        referencePoint:
          input.deliveryMethod === "standard"
            ? input.reference?.trim() || null
            : null,
        paymentMethod: input.paymentMethod,
        changeForCents,
        shippingCents,
        couponId,
        couponCode: appliedCouponCode,
        discountCents,
        totalCents: total,
      })
      .returning({ id: reservations.id });
    await tx
      .insert(reservationItems)
      .values(lines.map((l) => ({ ...l, reservationId: r.id })));
    return r.id;
  }).catch((err: Error) => {
    if (err.message === "ESTOQUE_INDISPONIVEL") return "ESTOQUE";
    if (err.message === "CUPOM_INDISPONIVEL") return "CUPOM";
    throw err;
  });

  if (reservationId === "CUPOM")
    return jsonError("O cupom atingiu o limite de usos. Tente outro.", 409);
  if (!reservationId || reservationId === "ESTOQUE")
    return jsonError("Um dos produtos acabou de esgotar. Revise o carrinho.", 409);

  let referralRecorded = false;
  const referralCode = typeof body.referralCode === "string" ? body.referralCode : "";
  if (/^[0-9a-f-]{36}$/i.test(referralCode)) {
    try {
      referralRecorded = await attachReferralToReservation({ code: referralCode, phone: input.whatsapp, reservationId });
    } catch (error) {
      console.warn("[referrals] indicação não registrada:", (error as Error).message);
    }
  }

  const exp = Math.floor(Date.now() / 1000) + RESERVATION_ACCESS_MAX_AGE;
  const access = signReservationAccess(reservationId, exp);
  const reservationUrl = `/reserva/${reservationId}?t=${encodeURIComponent(access)}`;
  const base = requestBaseUrl(req);

  let payment: {
    automatic: boolean;
    status: string;
    checkoutUrl?: string | null;
  } = { automatic: false, status: "manual" };
  if (input.paymentMethod === "pix" && isAutomaticPixAvailable()) {
    const charge = await createAutomaticPixForReservation({
      reservationId,
      totalCents: total,
      description: `Reserva ${reservationId.slice(0, 8).toUpperCase()} — ${
        getSettings().storeName
      }`,
      successUrl: `${base}${reservationUrl}`,
      cancelUrl: `${base}${reservationUrl}`,
      expiredUrl: `${base}${reservationUrl}`,
    });
    payment = {
      automatic: charge.provider === "asaas",
      status: charge.status,
      checkoutUrl: charge.checkoutUrl,
    };
  }

  await trackServerEvent("reservation_created", {
    productId: lines[0]?.productId ?? null,
    valueCents: total,
  });

  return jsonNoStore({
    reservationId,
    access,
    accessExpiresAt: exp,
    url: reservationUrl,
    payment,
    referralRecorded,
  });
}
