import { NextResponse } from "next/server";
import { inArray } from "drizzle-orm";
import { db } from "@/db";
import { products, reservationItems, reservations } from "@/db/schema";
import { getSettings } from "@/lib/config";
import { calcShipping } from "@/lib/shipping";
import {
  onlyDigits,
  parseMoneyToCents,
  validateReservation,
  type ReservationInput,
} from "@/lib/validation";

type RawItem = { productId?: unknown; variant?: unknown; quantity?: unknown };

const s = (v: unknown) => (typeof v === "string" ? v : "");

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object")
    return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });

  const input: ReservationInput = {
    name: s(body.name),
    instagram: s(body.instagram),
    whatsapp: s(body.whatsapp),
    neighborhood: s(body.neighborhood),
    address: s(body.address),
    number: s(body.number),
    complement: s(body.complement),
    reference: s(body.reference),
    paymentMethod: body.paymentMethod === "cash" ? "cash" : body.paymentMethod === "pix" ? "pix" : ("" as "pix"),
    changeFor: s(body.changeFor),
  };

  const errors = validateReservation(input);
  if (Object.keys(errors).length > 0)
    return NextResponse.json({ error: "Dados inválidos.", errors }, { status: 400 });

  const rawItems: RawItem[] = Array.isArray(body.items) ? body.items : [];
  if (rawItems.length === 0 || rawItems.length > 50)
    return NextResponse.json({ error: "Reserva sem itens." }, { status: 400 });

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
      return NextResponse.json({ error: "Item inválido." }, { status: 400 });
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
    if (!p || !p.isActive)
      return NextResponse.json({ error: "Produto indisponível." }, { status: 400 });
    if (p.stockStatus === "sold_out")
      return NextResponse.json({ error: `${p.name} está esgotado.` }, { status: 400 });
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
  if (!ship)
    return NextResponse.json({ error: "Entrega indisponível." }, { status: 400 });
  const total = subtotal + ship.valor_cents;

  let changeForCents: number | null = null;
  if (input.paymentMethod === "cash" && input.changeFor?.trim()) {
    changeForCents = parseMoneyToCents(input.changeFor);
    if (changeForCents !== null && changeForCents < total)
      return NextResponse.json(
        { error: "Dados inválidos.", errors: { changeFor: "O troco deve ser maior ou igual ao total." } },
        { status: 400 },
      );
  }

  const reservationId = await db.transaction(async (tx) => {
    const [r] = await tx
      .insert(reservations)
      .values({
        buyerName: input.name.trim(),
        buyerInstagram: "@" + input.instagram.trim().replace(/^@/, ""),
        buyerWhatsapp: onlyDigits(input.whatsapp),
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
    await tx
      .insert(reservationItems)
      .values(lines.map((l) => ({ ...l, reservationId: r.id })));
    return r.id;
  });

  return NextResponse.json({ reservationId });
}
