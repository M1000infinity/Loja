import { desc, inArray } from "drizzle-orm";
import { db } from "@/db";
import { reservationItems, reservations } from "@/db/schema";
import { formatBRL, formatDateTime, PAYMENT_LABEL } from "@/lib/format";
import { getCsrfToken } from "@/lib/csrf";
import { requireAdmin, isOwner } from "@/lib/auth";

const STATUSES = [
  ["pending", "Pendente"],
  ["confirmed", "Confirmada"],
  ["cancelled", "Cancelada"],
] as const;

const STATUS_LABEL: Record<string, string> = {
  pending: "Pendente",
  confirmed: "Confirmada",
  cancelled: "Cancelada",
};

export default async function AdminReservations({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const user = await requireAdmin();
  const owner = isOwner(user);
  const { error, ok } = await searchParams;
  const csrf = await getCsrfToken();
  const list = await db.select().from(reservations).orderBy(desc(reservations.createdAt));
  const items = list.length
    ? await db
        .select()
        .from(reservationItems)
        .where(inArray(reservationItems.reservationId, list.map((r) => r.id)))
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Vendas</h1>
        <p className="text-sm text-neutral-500">
          {owner
            ? "Acompanhe as reservas e atualize o status."
            : "Visualização das reservas. A alteração de status é exclusiva do admin principal."}
        </p>
      </div>
      {error && (
        <p className="rounded-lg border border-red-900 p-3 text-sm text-red-400">{error}</p>
      )}
      {ok && (
        <p className="rounded-lg border border-neon/40 bg-neon/5 p-3 text-sm text-neon">{ok}</p>
      )}
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface text-neutral-400">
            <tr>
              <th className="p-3">Nome</th>
              <th className="p-3">Instagram</th>
              <th className="p-3">WhatsApp</th>
              <th className="p-3">Itens</th>
              <th className="p-3">Entrega</th>
              <th className="p-3">Pagamento</th>
              <th className="p-3">Total</th>
              <th className="p-3">Status</th>
              <th className="p-3">Data</th>
            </tr>
          </thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.id} className="border-t border-line align-top">
                <td className="p-3">{r.buyerName}</td>
                <td className="p-3">{r.buyerInstagram}</td>
                <td className="p-3">{r.buyerWhatsapp}</td>
                <td className="p-3">
                  {items
                    .filter((i) => i.reservationId === r.id)
                    .map((i) => (
                      <div key={i.id}>
                        {i.quantity}× {i.productName ?? "Produto"}
                        {i.variant ? ` (${i.variant})` : ""}
                      </div>
                    ))}
                </td>
                <td className="p-3 text-xs text-neutral-300">
                  {r.deliveryMethod === "standard" ? (
                    <>
                      <div className="font-medium text-neon">Entrega padrão</div>
                      <div>
                        {r.address}, {r.number}
                        {r.complement ? ` (${r.complement})` : ""}
                      </div>
                      <div>
                        {r.neighborhood} · {r.city}/{r.uf}
                        {r.cep ? ` · CEP ${r.cep}` : ""}
                      </div>
                      {r.referencePoint && (
                        <div className="text-neutral-500">Ref.: {r.referencePoint}</div>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="font-medium text-amber-300">Combinar pelo WhatsApp</div>
                      {r.deliveryNote && (
                        <div className="text-neutral-500">Pref.: {r.deliveryNote}</div>
                      )}
                    </>
                  )}
                </td>
                <td className="p-3">
                  {PAYMENT_LABEL[r.paymentMethod]}
                  {r.paymentMethod === "cash" && r.changeForCents ? (
                    <div className="text-xs text-neutral-500">
                      troco p/ {formatBRL(r.changeForCents)}
                    </div>
                  ) : null}
                  {r.paymentProvider === "asaas" && (
                    <div
                      className={`mt-1 text-[11px] ${
                        r.paymentStatus === "paid"
                          ? "text-emerald-400"
                          : r.paymentStatus === "paid_after_cancel" ||
                              r.paymentStatus === "error"
                            ? "text-red-400"
                            : "text-neutral-500"
                      }`}
                    >
                      Asaas: {r.paymentStatus}
                      {r.paymentError && (
                        <div className="mt-1 max-w-xs text-[11px] text-red-300">
                          {r.paymentError}
                        </div>
                      )}
                    </div>
                  )}
                </td>
                <td className="p-3">
                  {formatBRL(r.totalCents)}
                  {(r.discountCents ?? 0) > 0 && (
                    <div className="text-xs text-emerald-400">
                      cupom {r.couponCode}: −{formatBRL(r.discountCents ?? 0)}
                    </div>
                  )}
                </td>
                <td className="p-3">
                  {owner ? (
                    <form method="post" action="/api/admin/reservas" className="flex gap-1">
                      <input type="hidden" name="csrf" value={csrf} />
                      <input type="hidden" name="id" value={r.id} />
                      <select
                        name="status"
                        defaultValue={r.status ?? "pending"}
                        className="input !w-auto !py-1"
                      >
                        {STATUSES.map(([v, l]) => (
                          <option key={v} value={v}>
                            {l}
                          </option>
                        ))}
                      </select>
                      <button className="btn !px-3 !py-1">OK</button>
                    </form>
                  ) : (
                    <span className="rounded-full border border-line px-2.5 py-1 text-xs text-neutral-300">
                      {STATUS_LABEL[r.status ?? "pending"]}
                    </span>
                  )}
                </td>
                <td className="p-3 text-neutral-400">{formatDateTime(r.createdAt)}</td>
              </tr>
            ))}
            {list.length === 0 && (
              <tr>
                <td colSpan={9} className="p-4 text-neutral-500">
                  Nenhuma reserva.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
