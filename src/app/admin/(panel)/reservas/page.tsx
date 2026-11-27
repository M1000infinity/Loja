import { desc, inArray } from "drizzle-orm";
import { db } from "@/db";
import { reservationItems, reservations } from "@/db/schema";
import { formatBRL, formatDateTime, PAYMENT_LABEL } from "@/lib/format";
import { formatCep } from "@/lib/config";
import { getCsrfToken } from "@/lib/csrf";

const STATUSES = [
  ["pending", "Pendente"],
  ["confirmed", "Confirmada"],
  ["cancelled", "Cancelada"],
] as const;

export default async function AdminReservations({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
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
      <h1 className="text-2xl font-bold">Reservas</h1>
      {error && (
        <p className="rounded-lg border border-red-900 p-3 text-sm text-red-400">{error}</p>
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
                  <div>
                    {r.address}, {r.number}
                    {r.complement ? ` (${r.complement})` : ""}
                  </div>
                  <div>
                    {r.neighborhood} · {r.city}/{r.uf} · {formatCep(r.cep ?? "")}
                  </div>
                  <div className="text-neutral-500">Ref.: {r.referencePoint}</div>
                </td>
                <td className="p-3">
                  {PAYMENT_LABEL[r.paymentMethod]}
                  {r.paymentMethod === "cash" && r.changeForCents ? (
                    <div className="text-xs text-neutral-500">
                      troco p/ {formatBRL(r.changeForCents)}
                    </div>
                  ) : null}
                </td>
                <td className="p-3">{formatBRL(r.totalCents)}</td>
                <td className="p-3">
                  <form method="post" action="/api/admin/reservas" className="flex gap-1">
                    <input type="hidden" name="csrf" value={csrf} />
                    <input type="hidden" name="id" value={r.id} />
                    <select name="status" defaultValue={r.status ?? "pending"} className="input !w-auto !py-1">
                      {STATUSES.map(([v, l]) => (
                        <option key={v} value={v}>
                          {l}
                        </option>
                      ))}
                    </select>
                    <button className="btn !px-3 !py-1">OK</button>
                  </form>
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
