import { eq } from "drizzle-orm";
import { db } from "@/db";
import { reservations } from "@/db/schema";
import { getAdminUser, isOwner } from "@/lib/auth";
import { verifyCsrf } from "@/lib/csrf";
import { redirectTo, redirectWithError, redirectWithSuccess } from "@/lib/adminUrl";
import { isSameOriginRequest } from "@/lib/security";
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

  const fd = await req.formData();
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

  await db.update(reservations).set({ status: to }).where(eq(reservations.id, id));

  return redirectWithSuccess(req, PATH, "Status da venda atualizado.");
}
