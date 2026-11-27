import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { notifyRequests, products } from "@/db/schema";
import { onlyDigits } from "@/lib/validation";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const wa = onlyDigits(String(body?.whatsapp ?? ""));
  if (wa.length < 10 || wa.length > 13)
    return NextResponse.json({ error: "WhatsApp inválido." }, { status: 400 });

  const productId = String(body?.productId ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(productId))
    return NextResponse.json({ error: "Produto inválido." }, { status: 400 });

  const [p] = await db
    .select({ id: products.id })
    .from(products)
    .where(eq(products.id, productId))
    .limit(1);
  if (!p)
    return NextResponse.json({ error: "Produto não encontrado." }, { status: 404 });

  await db.insert(notifyRequests).values({ productId, whatsapp: wa });
  return NextResponse.json({ ok: true });
}
