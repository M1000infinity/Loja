import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { products, referralConversions, reservationItems, reservations } from "@/db/schema";
import { getAdminUser, isOwner } from "@/lib/auth";
import { verifyCsrf } from "@/lib/csrf";
import { redirectTo, redirectWithError, redirectWithSuccess } from "@/lib/adminUrl";
import { isSameOriginRequest } from "@/lib/http";
import { qualifyReferralForReservation } from "@/lib/referrals";
import {
  canTransition,
  RESERVATION_STATUSES,
  type ReservationStatus,
} from "@/lib/reservationStatus";

export const dynamic = "force-dynamic";

const PATH = "/admin/reservas";

/**
 * Alteração de status de venda é exclusiva do admin principal.
 * A equipe pode visualizar as vendas, mas não muda status nem dados.
 */
export async function POST(req: Request) {
  const user = await getAdminUser();
  if (!user) return redirectTo(req, "/admin/login");
  if (!isOwner(user))
    return redirectWithError(req, PATH, "Somente o admin principal pode alterar o status das vendas.");
  if (!isSameOriginRequest(req)) return redirectWithError(req, PATH, "Origem não permitida.");

  const fd = await req.formData().catch(() => null);
  if (!fd) return redirectWithError(req, PATH, "Requisição inválida.");
  const id = String(fd.get("id") ?? "").trim();
  const status = String(fd.get("status") ?? "");

  if (!(await verifyCsrf(req, fd)))
    return redirectWithError(
      req,
      PATH,
      "Não foi possível confirmar a operação. Atualize a página e tente novamente.",
    );
  if (!/^[0-9a-f-]{36}$/i.test(id) || !RESERVATION_STATUSES.includes(status as ReservationStatus))
    return redirectWithError(req, PATH, "Dados inválidos.");

  const [current] = await db
    .select({ status: reservations.status })
    .from(reservations)
    .where(eq(reservations.id, id))
    .limit(1);
  if (!current) return redirectWithError(req, PATH, "Venda não encontrada.");

  const from = (current.status ?? "pending") as ReservationStatus;
  const to = status as ReservationStatus;
  if (!canTransition(from, to, true))
    return redirectWithError(req, PATH, "Essa mudança de status não é permitida.");

  try {
    await db.transaction(async (tx) => {
      await tx.update(reservations).set({ status: to }).where(eq(reservations.id, id));

      // Cancelamento devolve as unidades ao estoque. Reabrir uma venda
      // cancelada baixa novamente, sem deixar o estoque negativo.
      if (to === "cancelled" && from !== "cancelled") {
        const items = await tx
          .select({
            productId: reservationItems.productId,
            quantity: reservationItems.quantity,
          })
          .from(reservationItems)
          .where(eq(reservationItems.reservationId, id));
        for (const item of items) {
          if (!item.productId) continue;
          await tx
            .update(products)
            .set({ stockQuantity: sql`${products.stockQuantity} + ${item.quantity}` })
            .where(eq(products.id, item.productId));
        }
        // Reserva cancelada antes da confirmação não deve bloquear a mesma
        // pessoa de participar quando fizer um novo pedido válido.
        await tx.delete(referralConversions).where(
          sql`${referralConversions.reservationId} = ${id} and ${referralConversions.status} = 'pending'`,
        );
      }

      if (from === "cancelled" && to !== "cancelled") {
        const items = await tx
          .select({
            productId: reservationItems.productId,
            productName: reservationItems.productName,
            quantity: reservationItems.quantity,
          })
          .from(reservationItems)
          .where(eq(reservationItems.reservationId, id));
        for (const item of items) {
          if (!item.productId) continue;
          // Atualização condicional: se o estoque foi vendido a outra pessoa,
          // nenhuma linha é alterada e a reabertura é recusada.
          const updated = await tx
            .update(products)
            .set({
              stockQuantity: sql`${products.stockQuantity} - ${item.quantity}`,
            })
            .where(
              sql`${products.id} = ${item.productId} and ${products.stockQuantity} >= ${item.quantity}`,
            )
            .returning({ id: products.id });
          if (updated.length === 0) {
            throw new Error(
              `Estoque insuficiente para reabrir: ${item.productName}. Ajuste o estoque antes.`,
            );
          }
        }
      }
    });
  } catch (err) {
    return redirectWithError(
      req,
      PATH,
      err instanceof Error ? err.message : "Não foi possível alterar o status.",
    );
  }

  if (to === "confirmed") {
    try { await qualifyReferralForReservation(id); }
    catch (error) { console.warn("[referrals] recompensa não processada:", (error as Error).message); }
  }
  return redirectWithSuccess(req, PATH, "Status da venda atualizado.");
}
