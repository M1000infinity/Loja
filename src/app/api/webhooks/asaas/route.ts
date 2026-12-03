import { eq } from "drizzle-orm";
import { db } from "@/db";
import { asaasWebhookEvents } from "@/db/schema";
import { verifyAsaasWebhookToken } from "@/lib/asaas";
import { bodyTooLarge, jsonError, jsonNoStore } from "@/lib/http";
import {
  markAsaasCheckoutStatus,
  reconcileAsaasCheckout,
  reconcileAsaasPayment,
} from "@/lib/payments";

export const dynamic = "force-dynamic";

const PAYMENT_EVENTS = new Set([
  "PAYMENT_CREATED",
  "PAYMENT_CONFIRMED",
  "PAYMENT_RECEIVED",
  "PAYMENT_OVERDUE",
  "PAYMENT_DELETED",
  "PAYMENT_REFUNDED",
  "PAYMENT_RESTORED",
]);

const CHECKOUT_EVENTS = new Set([
  "CHECKOUT_CREATED",
  "CHECKOUT_PAID",
  "CHECKOUT_CANCELED",
  "CHECKOUT_EXPIRED",
]);

/**
 * Webhook do Asaas. O token é validado, o ID do evento garante idempotência e
 * o pagamento só é confirmado após consulta server-side na API do Asaas.
 */
export async function POST(req: Request) {
  if (bodyTooLarge(req, 64 * 1024)) return jsonError("Requisição muito grande.", 413);
  if (!verifyAsaasWebhookToken(req.headers.get("asaas-access-token")))
    return jsonError("Não autorizado.", 401);

  const body = await req.json().catch(() => null);
  const eventId = typeof body?.id === "string" ? body.id.trim() : "";
  const event = typeof body?.event === "string" ? body.event.trim() : "";
  const paymentId =
    typeof body?.payment?.id === "string" ? body.payment.id.trim() : null;
  const checkoutId =
    typeof body?.checkout?.id === "string" ? body.checkout.id.trim() : null;
  if (!eventId || !event || eventId.length > 120 || event.length > 80)
    return jsonError("Evento inválido.", 400);

  const inserted = await db
    .insert(asaasWebhookEvents)
    .values({ id: eventId, event, paymentId: paymentId ?? checkoutId })
    .onConflictDoNothing()
    .returning({ id: asaasWebhookEvents.id });

  if (inserted.length === 0) {
    const [existing] = await db
      .select({ processedAt: asaasWebhookEvents.processedAt })
      .from(asaasWebhookEvents)
      .where(eq(asaasWebhookEvents.id, eventId))
      .limit(1);
    if (existing?.processedAt) return jsonNoStore({ received: true, duplicate: true });
  }

  try {
    if (CHECKOUT_EVENTS.has(event) && checkoutId) {
      if (event === "CHECKOUT_PAID") {
        const result = await reconcileAsaasCheckout(checkoutId);
        if (!result.ok && result.reason === "reservation_not_found")
          return jsonError("Reserva do checkout não localizada.", 503);
        if (!result.ok) {
          await db
            .update(asaasWebhookEvents)
            .set({ processedAt: new Date() })
            .where(eq(asaasWebhookEvents.id, eventId));
          return jsonNoStore({ received: true, ignored: result.reason });
        }
      } else if (event === "CHECKOUT_CANCELED") {
        await markAsaasCheckoutStatus(checkoutId, "cancelled");
      } else if (event === "CHECKOUT_EXPIRED") {
        await markAsaasCheckoutStatus(checkoutId, "expired");
      }
    } else if (PAYMENT_EVENTS.has(event) && paymentId) {
      const result = await reconcileAsaasPayment(paymentId);
      if (!result.ok && result.reason === "reservation_not_found")
        return jsonError("Cobrança ainda não registrada na loja.", 503);
      if (!result.ok) {
        await db
          .update(asaasWebhookEvents)
          .set({ processedAt: new Date() })
          .where(eq(asaasWebhookEvents.id, eventId));
        return jsonNoStore({ received: true, ignored: result.reason });
      }
    }

    await db
      .update(asaasWebhookEvents)
      .set({ processedAt: new Date() })
      .where(eq(asaasWebhookEvents.id, eventId));
    return jsonNoStore({ received: true });
  } catch {
    return jsonError("Falha temporária ao processar o evento.", 500);
  }
}
