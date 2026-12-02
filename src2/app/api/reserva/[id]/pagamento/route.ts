import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { reservations } from "@/db/schema";
import { ACCESS_COOKIE, reservationAccessFrom } from "@/lib/reservation";
import { getPaymentForReservation } from "@/lib/payments/service";
import { paymentsConfig } from "@/lib/payments/config";
import { jsonError, jsonNoStore } from "@/lib/security";

export const dynamic = "force-dynamic";

/**
 * Estado do Pix automático de uma reserva (consulta usada pela página).
 * Exige o mesmo token de acesso da reserva; não expõe dados pessoais.
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return jsonError("Reserva não encontrada.", 404);

  const store = await cookies();
  const access = reservationAccessFrom(id, null, store.get(ACCESS_COOKIE)?.value);
  if (!access.token) return jsonError("Reserva não encontrada.", 404);

  if (!paymentsConfig().enabled)
    return jsonNoStore({ automatic: false, status: "pending", amountCents: 0 });

  const [reservation] = await db
    .select({ id: reservations.id, paymentMethod: reservations.paymentMethod })
    .from(reservations)
    .where(eq(reservations.id, id))
    .limit(1);
  if (!reservation) return jsonError("Reserva não encontrada.", 404);

  // Somente leitura: a cobrança é criada uma única vez na criação da reserva
  // (ou manualmente pelo admin). Polling nunca dispara chamadas ao provedor.
  const view = await getPaymentForReservation(id);
  void reservation;

  if (!view) return jsonNoStore({ automatic: true, status: "pending", amountCents: 0 });

  return jsonNoStore({
    automatic: true,
    status: view.status,
    providerStatus: view.providerStatus,
    qrPayload: view.qrPayload,
    qrImageBase64: view.qrImageBase64,
    amountCents: view.amountCents,
    expiresAt: view.expiresAt,
    paidAt: view.paidAt,
    error: view.error,
  });
}
