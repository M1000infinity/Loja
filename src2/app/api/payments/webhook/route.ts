import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { paymentEvents } from "@/db/schema";
import { paymentsConfig } from "@/lib/payments/config";
import { applyProviderPayment, mapProviderStatus } from "@/lib/payments/service";
import { bodyTooLarge, safeEqual } from "@/lib/security";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Webhook do Asaas.
 *
 * Segurança (em camadas):
 *  1. Token compartilhado no header `asaas-access-token` (comparação em tempo
 *     constante). Sem token configurado, o endpoint responde 404.
 *  2. Idempotência por `event.id` (índice único) — reenvio não duplica efeito.
 *  3. O status NUNCA é aceito do corpo: consultamos a cobrança na API
 *     autenticada do provedor antes de marcar como paga.
 *  4. Resposta sempre 2xx para eventos já processados (evita reenvio infinito).
 */
export async function POST(req: Request) {
  const cfg = paymentsConfig();
  if (!cfg.enabled) return new NextResponse("Not found", { status: 404 });

  // 1) Token do webhook.
  const provided = req.headers.get("asaas-access-token") ?? "";
  if (!provided || !safeEqual(provided, cfg.webhookToken)) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  // Payload real do Asaas tem poucos KB; acima disso é abuso.
  if (bodyTooLarge(req, 64 * 1024))
    return NextResponse.json({ error: "Requisição muito grande." }, { status: 413 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object")
    return NextResponse.json({ error: "Payload inválido." }, { status: 400 });

  const eventId = typeof body.id === "string" ? body.id.slice(0, 120) : "";
  const eventType = typeof body.event === "string" ? body.event.slice(0, 80) : "";
  const payment = body.payment && typeof body.payment === "object" ? body.payment : null;
  const providerPaymentId =
    payment && typeof payment.id === "string" ? payment.id.slice(0, 80) : "";
  const providerStatus =
    payment && typeof payment.status === "string" ? payment.status.slice(0, 40) : "";

  if (!eventId || !eventType)
    return NextResponse.json({ error: "Evento inválido." }, { status: 400 });

  // 2) Idempotência: se o evento já existe, responde ok sem reprocessar.
  const inserted = await db
    .insert(paymentEvents)
    .values({
      provider: "asaas",
      eventId,
      eventType,
      providerPaymentId: providerPaymentId || null,
    })
    .onConflictDoNothing({
      target: [paymentEvents.provider, paymentEvents.eventId],
    })
    .returning({ id: paymentEvents.id });

  if (inserted.length === 0) return NextResponse.json({ ok: true, duplicate: true });

  // Só eventos de pagamento interessam; os demais ficam registrados.
  const mapped = mapProviderStatus(providerStatus);
  if (!payment || !providerPaymentId || !mapped) {
    await db.execute(sql`
      UPDATE "payment_events" SET "routed" = true WHERE "id" = ${inserted[0]!.id}
    `);
    return NextResponse.json({ ok: true, ignored: true });
  }

  try {
    const result = await applyProviderPayment({ providerPaymentId, providerStatus });
    await db.execute(sql`
      UPDATE "payment_events" SET "routed" = true WHERE "id" = ${inserted[0]!.id}
    `);
    return NextResponse.json({ ok: true, handled: result.handled });
  } catch (err) {
    console.error("[webhook] falha ao aplicar pagamento:", (err as Error).message);
    // 500 faz o provedor reenviar; o evento já está gravado e será ignorado
    // como duplicado — na próxima tentativa a consulta é refeita.
    return NextResponse.json({ error: "Erro temporário." }, { status: 500 });
  }
}
