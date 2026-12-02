import { inArray } from "drizzle-orm";
import { db } from "@/db";
import { products, reservationItems, reservations } from "@/db/schema";
import { getSettings } from "@/lib/config";
import { calcShipping } from "@/lib/shipping";
import { onlyDigits, parseMoneyToCents, validateReservation, type ReservationInput } from "@/lib/validation";
import { signReservationAccess } from "@/lib/session";
import { RESERVATION_ACCESS_MAX_AGE } from "@/lib/reservation";
import { bodyTooLarge, isSameOriginRequest, jsonError, jsonNoStore } from "@/lib/security";
import { checkRateLimit, hitRateLimit, rateLimitKey } from "@/lib/rateLimit";
import { paymentsPublicConfig } from "@/lib/payments/config";
import { ensurePayment } from "@/lib/payments/service";

type RawItem = { productId?: unknown; variant?: unknown; quantity?: unknown };

const s = (v: unknown) => (typeof v === "string" ? v : "");
const WINDOW_MS = 60 * 60 * 1000;

export async function POST(req: Request) {
  if (!isSameOriginRequest(req)) return jsonError("Origem não permitida.", 403);
  if (bodyTooLarge(req, 64 * 1024)) return jsonError("Requisição muito grande.", 413);

  // Anti-spam: limite por IP (em memória; ver SEGURANCA.md).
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
    document: s(body.document),
    neighborhood: s(body.neighborhood),
    address: s(body.address),
    number: s(body.number),
    complement: s(body.complement),
    reference: s(body.reference),
    paymentMethod: body.paymentMethod === "cash" ? "cash" : body.paymentMethod === "pix" ? "pix" : ("" as "pix"),
    changeFor: s(body.changeFor),
  };

  // Limites de tamanho extras (defesa contra payload inflado).
  if (
    input.name.length > 120 ||
    input.address.length > 200 ||
    input.neighborhood.length > 100 ||
    input.reference.length > 200 ||
    (input.complement ?? "").length > 100
  )
    return jsonError("Dados inválidos.");

  // Pix automático ligado? Então o CPF é obrigatório para emitir a cobrança.
  const { automatic } = paymentsPublicConfig();
  const errors = validateReservation(input, { requireDocument: automatic && input.paymentMethod === "pix" });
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
      variant: typeof it.variant === "string" && it.variant ? it.variant.slice(0, 100) : null,
      quantity: q,
    });
  }

  // Preços sempre vêm do banco, nunca do cliente.
  const dbProducts = await db
    .select()
    .from(products)
    .where(inArray(products.id, [...new Set(parsed.map((p) => p.productId))]));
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

  // Entrega: CEP/UF/cidade são sempre os fixos do servidor (cliente não altera).
  const { delivery } = getSettings();
  const ship = calcShipping(delivery.cep);
  if (!ship) return jsonError("Entrega indisponível.", 400);
  const total = subtotal + ship.valor_cents;

  let changeForCents: number | null = null;
  if (input.paymentMethod === "cash" && input.changeFor?.trim()) {
    changeForCents = parseMoneyToCents(input.changeFor);
    if (changeForCents !== null && changeForCents < total)
      return jsonNoStore(
        { error: "Dados inválidos.", errors: { changeFor: "O troco deve ser maior ou igual ao total." } },
        { status: 400 },
      );
  }

  hitRateLimit("reserva", key, WINDOW_MS);

  const reservationId = await db.transaction(async (tx) => {
    const [r] = await tx
      .insert(reservations)
      .values({
        buyerName: input.name.trim().replace(/\s+/g, " "),
        buyerInstagram: "@" + input.instagram.trim().replace(/^@/, ""),
        buyerWhatsapp: onlyDigits(input.whatsapp),
        buyerDocument:
          input.paymentMethod === "pix" && input.document?.trim()
            ? onlyDigits(input.document)
            : null,
        cep: delivery.cep,
        address: input.address.trim(),
        number: input.number.trim(),
        complement: input.complement?.trim() || null,
        neighborhood: input.neighborhood.trim(),
        city: delivery.city,
        uf: delivery.uf,
        referencePoint: input.reference.trim(),
        paymentMethod: input.paymentMethod,
        changeForCents,
        shippingCents: ship.valor_cents,
        totalCents: total,
      })
      .returning({ id: reservations.id });
    await tx.insert(reservationItems).values(lines.map((l) => ({ ...l, reservationId: r.id })));
    return r.id;
  });

  // O link de consulta carrega um token assinado com prazo. O UUID sozinho
  // deixa de ser suficiente para abrir a página da reserva.
  // Com o provedor configurado, gera a cobrança Pix dinâmica agora (se falhar,
  // a reserva continua válida e a página mostra o fallback sem confirmação
  // automática). Nunca bloqueia a criação da reserva por erro do provedor.
  let paymentStatus: string | null = null;
  if (automatic && input.paymentMethod === "pix") {
    try {
      paymentStatus = await ensurePayment(reservationId);
    } catch (err) {
      console.warn("[payments] cobrança automática indisponível:", (err as Error).message);
      paymentStatus = "failed";
    }
  }

  const exp = Math.floor(Date.now() / 1000) + RESERVATION_ACCESS_MAX_AGE;
  const access = signReservationAccess(reservationId, exp);

  return jsonNoStore({
    reservationId,
    access,
    accessExpiresAt: exp,
    url: `/reserva/${reservationId}?t=${encodeURIComponent(access)}`,
    payment: { automatic, status: paymentStatus },
  });
}
