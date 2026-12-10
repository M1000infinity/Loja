import { eq } from "drizzle-orm";
import { db } from "@/db";
import { reservations } from "@/db/schema";
import { qualifyReferralForReservation } from "@/lib/referrals";
import {
  AsaasRequestError,
  createAsaasCheckout,
  getAsaasPayment,
  isAsaasWebhookConfigured,
  listAsaasPaymentsByCheckoutSession,
  type AsaasPayment,
} from "@/lib/asaas";

export function paymentReference(reservationId: string) {
  return `reserva:${reservationId}`;
}

/** O Pix automático só é usado com API e token de webhook configurados. */
export function isAutomaticPixAvailable() {
  return isAsaasWebhookConfigured() && !!process.env.ASAAS_API_KEY?.trim();
}

export type AutomaticPixCharge = {
  provider: "asaas" | "manual";
  status: "pending" | "paid" | "error";
  checkoutUrl?: string | null;
};

/**
 * Cria um Checkout hospedado pelo Asaas. O pagador informa os próprios dados
 * na página do Asaas; a loja não coleta nem armazena CPF/CNPJ.
 */
export async function createAutomaticPixForReservation(input: {
  reservationId: string;
  totalCents: number;
  description: string;
  successUrl: string;
  cancelUrl: string;
  expiredUrl: string;
}): Promise<AutomaticPixCharge> {
  if (!isAutomaticPixAvailable()) return { provider: "manual", status: "pending" };

  const reference = paymentReference(input.reservationId);
  try {
    const checkout = await createAsaasCheckout({
      reference,
      name: input.description,
      description: input.description,
      valueCents: input.totalCents,
      successUrl: input.successUrl,
      cancelUrl: input.cancelUrl,
      expiredUrl: input.expiredUrl,
    });
    const checkoutUrl =
      checkout.link ??
      `https://asaas.com/checkoutSession/show?id=${encodeURIComponent(checkout.id)}`;

    await db
      .update(reservations)
      .set({
        paymentProvider: "asaas",
        paymentStatus: "pending",
        asaasCheckoutId: checkout.id,
        asaasCheckoutUrl: checkoutUrl,
        paymentError: null,
      })
      .where(eq(reservations.id, input.reservationId));

    return { provider: "asaas", status: "pending", checkoutUrl };
  } catch (error) {
    // Guarda só código/descrição curta da API para diagnóstico no admin.
    // Nunca grava a chave, headers ou payload do pagador.
    const err =
      error instanceof AsaasRequestError
        ? error
        : new AsaasRequestError("CONNECTION_ERROR");
    const paymentError = `${err.code}${
      err.status ? ` (HTTP ${err.status})` : ""
    }${err.description ? `: ${err.description}` : ""}`.slice(0, 240);
    await db
      .update(reservations)
      .set({
        paymentProvider: "asaas",
        paymentStatus: "error",
        paymentError,
      })
      .where(eq(reservations.id, input.reservationId));
    return { provider: "asaas", status: "error" };
  }
}

export function isPaidStatus(status: string | null | undefined) {
  return status === "CONFIRMED" || status === "RECEIVED";
}

function paymentValueCents(payment: AsaasPayment) {
  return Math.round(Number(payment.value) * 100);
}

async function markPaid(
  reservation: typeof reservations.$inferSelect,
  payment: AsaasPayment,
) {
  const cancelled = reservation.status === "cancelled";
  await db
    .update(reservations)
    .set({
      asaasPaymentId: payment.id,
      asaasCustomerId: reservation.asaasCustomerId ?? payment.customer ?? null,
      paymentStatus: cancelled ? "paid_after_cancel" : "paid",
      paidAt: reservation.paidAt ?? new Date(),
      ...(cancelled ? {} : { status: "confirmed" }),
    })
    .where(eq(reservations.id, reservation.id));
  if (!cancelled) {
    try { await qualifyReferralForReservation(reservation.id); }
    catch (error) { console.warn("[referrals] recompensa não processada:", (error as Error).message); }
  }
  return { ok: true as const, paid: true, reservationId: reservation.id };
}

/**
 * Concilia um pagamento recebido pelo Checkout. A reserva é localizada pelo
 * ID do checkout e a cobrança é consultada na API com o filtro
 * checkoutSession — o webhook nunca confirma apenas pelo payload.
 */
export async function reconcileAsaasCheckout(checkoutId: string) {
  const [reservation] = await db
    .select()
    .from(reservations)
    .where(eq(reservations.asaasCheckoutId, checkoutId))
    .limit(1);
  if (!reservation) return { ok: false as const, reason: "reservation_not_found" };

  const payments = await listAsaasPaymentsByCheckoutSession(checkoutId);
  const expected = paymentReference(reservation.id);
  const payment = payments.find(
    (p) =>
      (p.externalReference === expected ||
        p.checkoutSession === checkoutId ||
        (!p.externalReference && !p.checkoutSession)) &&
      paymentValueCents(p) === reservation.totalCents &&
      (!p.billingType || p.billingType === "PIX"),
  );

  if (!payment) {
    const wrongValue = payments.some(
      (p) => paymentValueCents(p) !== reservation.totalCents,
    );
    if (wrongValue) return { ok: false as const, reason: "value_mismatch" };
    return { ok: false as const, reason: "payment_not_found" };
  }

  if (isPaidStatus(payment.status)) return markPaid(reservation, payment);

  const statusMap: Record<string, string> = {
    PENDING: "pending",
    OVERDUE: "overdue",
    REFUNDED: "refunded",
    DELETED: "deleted",
  };
  const mapped = statusMap[payment.status];
  if (mapped && reservation.paymentStatus !== "paid") {
    await db
      .update(reservations)
      .set({ paymentStatus: mapped })
      .where(eq(reservations.id, reservation.id));
  }
  return { ok: true as const, paid: false, status: payment.status };
}

/** Atualiza o estado da jornada sem confirmar pagamento. */
export async function markAsaasCheckoutStatus(
  checkoutId: string,
  status: "cancelled" | "expired",
) {
  const [reservation] = await db
    .select()
    .from(reservations)
    .where(eq(reservations.asaasCheckoutId, checkoutId))
    .limit(1);
  if (!reservation) return { ok: false as const, reason: "reservation_not_found" };
  if (reservation.paymentStatus !== "paid") {
    await db
      .update(reservations)
      .set({ paymentStatus: status })
      .where(eq(reservations.id, reservation.id));
  }
  return { ok: true as const, paid: false, status };
}

/** Compatibilidade com cobranças Pix diretas criadas pela versão anterior. */
export async function reconcileAsaasPayment(paymentId: string) {
  const payment = await getAsaasPayment(paymentId);
  const reference = payment.externalReference ?? "";
  const reservationId = reference.startsWith("reserva:")
    ? reference.slice("reserva:".length)
    : null;

  let [reservation] = await db
    .select()
    .from(reservations)
    .where(eq(reservations.asaasPaymentId, payment.id))
    .limit(1);

  // O pagamento pode ter nascido de um Checkout: nesse caso o vínculo mais
  // confiável é o checkoutSession retornado pela API.
  if (!reservation && payment.checkoutSession) {
    const [byCheckout] = await db
      .select()
      .from(reservations)
      .where(eq(reservations.asaasCheckoutId, payment.checkoutSession))
      .limit(1);
    if (byCheckout) reservation = byCheckout;
  }

  if (!reservation && reservationId) {
    const [byReference] = await db
      .select()
      .from(reservations)
      .where(eq(reservations.id, reservationId))
      .limit(1);
    if (byReference?.asaasCheckoutId) {
      reservation = byReference;
    }
  }
  if (!reservation) return { ok: false as const, reason: "reservation_not_found" };

  if (reservationId && reservationId !== reservation.id)
    return { ok: false as const, reason: "reference_mismatch" };
  if (
    payment.checkoutSession &&
    reservation.asaasCheckoutId &&
    payment.checkoutSession !== reservation.asaasCheckoutId
  )
    return { ok: false as const, reason: "checkout_mismatch" };
  if (paymentValueCents(payment) !== reservation.totalCents)
    return { ok: false as const, reason: "value_mismatch" };
  if (payment.billingType && payment.billingType !== "PIX")
    return { ok: false as const, reason: "billing_type_mismatch" };

  if (isPaidStatus(payment.status)) return markPaid(reservation, payment);

  const statusMap: Record<string, string> = {
    PENDING: "pending",
    OVERDUE: "overdue",
    REFUNDED: "refunded",
    DELETED: "deleted",
    RESTORED: "pending",
  };
  const mapped = statusMap[payment.status];
  if (mapped && reservation.paymentStatus !== "paid") {
    await db
      .update(reservations)
      .set({ paymentStatus: mapped })
      .where(eq(reservations.id, reservation.id));
  }
  return { ok: true as const, paid: false, status: payment.status };
}
