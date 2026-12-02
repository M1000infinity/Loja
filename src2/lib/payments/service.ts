import { eq } from "drizzle-orm";
import { db } from "@/db";
import { payments, reservations } from "@/db/schema";
import { paymentsConfig } from "@/lib/payments/config";
import {
  createCustomer,
  createPixPayment,
  getPayment,
  getPixQrCode,
  todayIso,
  type AsaasPayment,
} from "@/lib/payments/asaas";

/**
 * Orquestra a cobrança Pix automática de uma reserva.
 *
 * Regras de segurança:
 *  - idempotente: uma cobrança por reserva (a linha em `payments` é única);
 *  - não gera cobrança duplicada em visitas repetidas;
 *  - nunca sobrescreve uma cobrança já paga/estornada;
 *  - erro do provedor fica registrado em `lastError` e NÃO derruba a reserva
 *    (o cliente continua vendo a página com o fallback).
 */

export type PaymentView = {
  automatic: boolean;
  status: "pending" | "creating" | "awaiting_payment" | "in_review" | "paid" | "refunded" | "failed";
  providerStatus?: string | null;
  qrPayload?: string | null;
  qrImageBase64?: string | null;
  amountCents?: number;
  expiresAt?: Date | null;
  paidAt?: Date | null;
  error?: string | null;
};

export type Status = PaymentView["status"];

const TERMINAL: Status[] = ["paid", "refunded"];

/** Status crus do Asaas → status interno. */
export function mapProviderStatus(raw?: string | null): Status | null {
  switch (raw) {
    case "RECEIVED":
    case "CONFIRMED":
    case "RECEIVED_IN_CASH":
      return "paid";
    case "REFUNDED":
    case "PARTIALLY_REFUNDED":
      return "refunded";
    case "PENDING":
    case "AWAITING_PAYMENT":
    case "AWAITING_RISK_ANALYSIS":
      return "awaiting_payment";
    case "OVERDUE":
      return "awaiting_payment";
    case "REFUND_IN_PROGRESS":
    case "REFUND_REQUESTED":
      return "in_review";
    case "CHARGEBACK_REQUESTED":
    case "CHARGEBACK_DISPUTE":
    case "AWAITING_CHARGEBACK_REVERSAL":
      return "in_review";
    default:
      return null;
  }
}

/** Prazo de validade do QR Code dinâmico (mesmo dia + 7 dias de folga). */
function expiration(days = 7) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
}

export async function ensurePayment(reservationId: string): Promise<Status> {
  const cfg = paymentsConfig();
  if (!cfg.enabled) return "pending";

  const [reservation] = await db
    .select()
    .from(reservations)
    .where(eq(reservations.id, reservationId))
    .limit(1);
  if (!reservation) return "failed";
  if (reservation.paymentMethod !== "pix") return "pending";

  const [existing] = await db
    .select()
    .from(payments)
    .where(eq(payments.reservationId, reservationId))
    .limit(1);
  if (existing) {
    const status = existing.status as Status;
    if (TERMINAL.includes(status) || status === "in_review") return status;
    const fresh =
      Date.now() - (existing.lastAttemptAt?.getTime() ?? 0) < 60_000;
    // Cobrança válida já emitida: o QR do Asaas vale 1 pagamento por até
    // 12 meses (com chave Pix), então nunca emitimos outra por cima.
    if (status === "awaiting_payment" && existing.qrPayload) return status;
    // Em criação: respeita tentativas recentes (evita chamadas concorrentes).
    if (status === "creating" && fresh) return status;
    // Falhou ou ficou no meio do caminho: nova tentativa controlada.
    const last = existing.lastAttemptAt?.getTime() ?? 0;
    if (Date.now() - last < 60_000) return status;
  }

  // Não há cobrança automática sem CPF/CNPJ válido.
  if (!reservation.buyerDocument) {
    await db
      .update(payments)
      .set({ status: "failed", lastError: "Sem CPF/CNPJ válido.", lastAttemptAt: new Date() })
      .where(eq(payments.reservationId, reservationId));
    return "failed";
  }

  const [row] = await db
    .insert(payments)
    .values({
      reservationId,
      provider: "asaas",
      status: "creating",
      amountCents: reservation.totalCents,
      lastAttemptAt: new Date(),
    })
    .onConflictDoUpdate({
      target: payments.reservationId,
      set: { status: "creating", lastAttemptAt: new Date(), lastError: null },
    })
    .returning({ id: payments.id });

  const fail = async (error: string) => {
    await db
      .update(payments)
      .set({ status: "failed", lastError: error.slice(0, 500) })
      .where(eq(payments.id, row!.id));
    return "failed" as Status;
  };

  try {
    const customer = await createCustomer({
      name: reservation.buyerName,
      cpfCnpj: reservation.buyerDocument,
      externalReference: reservation.id,
    });
    if (!customer.ok) return await fail(customer.error);

    const charge = await createPixPayment({
      customer: customer.data.id,
      valueCents: reservation.totalCents,
      dueDate: todayIso(),
      externalReference: reservation.id,
      description: `Reserva ${reservation.id.slice(0, 8).toUpperCase()}`,
    });
    if (!charge.ok) return await fail(charge.error);

    const qr = await getPixQrCode(charge.data.id);
    if (!qr.ok) return await fail(qr.error);

    await db
      .update(payments)
      .set({
        providerCustomerId: customer.data.id,
        providerPaymentId: charge.data.id,
        providerStatus: charge.data.status,
        status: "awaiting_payment",
        qrPayload: qr.data.payload,
        qrImageBase64: qr.data.encodedImage,
        expiresAt: expiration(),
        lastError: null,
      })
      .where(eq(payments.id, row!.id));

    return "awaiting_payment";
  } catch (err) {
    return await fail((err as Error).message);
  }
}

/** Cobrança já registrada (sem chamar o provedor). */
export async function getPaymentForReservation(reservationId: string): Promise<PaymentView | null> {
  const [row] = await db
    .select()
    .from(payments)
    .where(eq(payments.reservationId, reservationId))
    .limit(1);
  if (!row) return null;
  return {
    automatic: true,
    status: row.status as Status,
    providerStatus: row.providerStatus,
    qrPayload: row.qrPayload,
    qrImageBase64: row.qrImageBase64,
    amountCents: row.amountCents,
    expiresAt: row.expiresAt,
    paidAt: row.paidAt,
    error: row.lastError,
  };
}

export type ApplyResult = { handled: boolean; status?: Status };

/**
 * Aplica o pagamento vindo do webhook.
 *
 * Segurança: o status é conferido DIRETAMENTE no provedor antes de marcar
 * como pago. O corpo do webhook sozinho nunca confirma uma venda.
 */
export async function applyProviderPayment(input: {
  providerPaymentId: string;
  providerStatus: string;
}): Promise<ApplyResult> {
  const cfg = paymentsConfig();
  if (!cfg.enabled) return { handled: false };

  const [row] = await db
    .select()
    .from(payments)
    .where(eq(payments.providerPaymentId, input.providerPaymentId))
    .limit(1);
  if (!row) return { handled: false };

  // Fonte da verdade: consulta autenticada no provedor.
  let provider: AsaasPayment = {
    id: input.providerPaymentId,
    status: input.providerStatus,
  };
  let verified = false;
  try {
    const check = await getPayment(input.providerPaymentId);
    if (check.ok) {
      provider = check.data;
      verified = true;
    }
  } catch {
    verified = false;
  }
  if (!verified) return { handled: true, status: row.status as Status };

  const mapped = mapProviderStatus(provider.status);
  if (!mapped) return { handled: true, status: row.status as Status };

  const already = row.status as Status;
  // Não regride uma venda paga; estorno e análise são registrados.
  if (already === "paid" && mapped === "awaiting_payment") {
    return { handled: true, status: already };
  }

  await db.transaction(async (tx) => {
    await tx
      .update(payments)
      .set({
        status: mapped,
        providerStatus: provider.status,
        paidAt: mapped === "paid" ? (row.paidAt ?? new Date()) : row.paidAt,
      })
      .where(eq(payments.id, row.id));

    if (mapped === "paid") {
      // Pagamento confirmado: a reserva passa a "confirmada" automaticamente.
      // Venda cancelada pelo owner não é reaberta por webhook.
      const [reservation] = await tx
        .select({ status: reservations.status })
        .from(reservations)
        .where(eq(reservations.id, row.reservationId))
        .limit(1);
      if (reservation && reservation.status !== "cancelled") {
        await tx
          .update(reservations)
          .set({ status: "confirmed" })
          .where(eq(reservations.id, row.reservationId));
      }
    }
  });

  return { handled: true, status: mapped };
}
