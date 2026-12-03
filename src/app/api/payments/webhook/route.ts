import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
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

  // 2) Idempotência: evento já concluído não repete o efeito. Se uma
  // tentativa anterior falhou antes de marcar `routed`, o reenvio do Asaas
  // precisa reprocessar — senão uma falha temporária perderia a confirmação.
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

  let eventRowId: string;
  if (inserted.length > 0) {
    eventRowId = inserted[0]!.id;
  } else {
    const [existing] = await db
      .select()
      .from(paymentEvents)
      .where(
        and(
          eq(paymentEvents.provider, "asaas"),
          eq(paymentEvents.eventId, eventId),
        ),
      )
      .limit(1);
    if (!existing || existing.routed)
      return NextResponse.json({ ok: true, duplicate: true });
    eventRowId = existing.id;
  }

  // Só eventos de pagamento interessam; os demais ficam registrados.
  const mapped = mapProviderStatus(providerStatus);
  if (!payment || !providerPaymentId || !mapped) {
    await db.execute(sql`
      UPDATE "payment_events" SET "routed" = true WHERE "id" = ${eventRowId}
    `);
    return NextResponse.json({ ok: true, ignored: true });
  }

  try {
    const result = await applyProviderPayment({ providerPaymentId, providerStatus });
    // `handled=false` = cobrança que não pertence a esta loja: registra o
    // evento e responde 200 para o Asaas não ficar reenviando.
    await db.execute(sql`
      UPDATE "payment_events" SET "routed" = true WHERE "id" = ${eventRowId}
    `);
    return NextResponse.json({ ok: true, handled: result.handled });
  } catch (err) {
    console.error("[webhook] falha ao aplicar pagamento:", (err as Error).message);
    // 500 faz o provedor reenviar. O evento continua com routed=false, então
    // o reenvio refaz a consulta ao provedor e tenta concluir a confirmação.
    return NextResponse.json({ error: "Erro temporário." }, { status: 500 });
  }
}
