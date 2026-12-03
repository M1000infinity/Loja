import { count, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { categories, productComments, products, reservations } from "@/db/schema";
import { formatBRL, formatDateTime } from "@/lib/format";
import { requireOwner } from "@/lib/auth";
import Link from "next/link";

export default async function AdminDashboard() {
  await requireOwner();
  const [[p], [c], [r], [pendingComments], recent] = await Promise.all([
    db.select({ v: count() }).from(products),
    db.select({ v: count() }).from(categories),
    db.select({ v: count() }).from(reservations).where(eq(reservations.status, "pending")),
    db
      .select({ v: count() })
      .from(productComments)
      .where(eq(productComments.isApproved, false)),
    db.select().from(reservations).orderBy(desc(reservations.createdAt)).limit(5),
  ]);

  const stats = [
    ["Produtos", p.v],
    ["Categorias", c.v],
    ["Reservas pendentes", r.v],
  ] as const;

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">Painel</h1>
      <div className="grid gap-4 sm:grid-cols-3">
        {stats.map(([label, value]) => (
          <div key={label} className="rounded-xl border border-line bg-surface p-5">
            <p className="text-sm text-neutral-400">{label}</p>
            <p className="mt-1 text-3xl font-bold text-neon">{value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Link
          href="/admin/metricas"
          className="rounded-xl border border-line bg-surface p-5 transition-colors hover:border-neon"
        >
          <p className="text-sm text-neutral-400">Funil e vendas</p>
          <p className="mt-1 font-semibold text-neon">Ver métricas →</p>
        </Link>
        <Link
          href="/admin/comentarios"
          className="rounded-xl border border-line bg-surface p-5 transition-colors hover:border-neon"
        >
          <p className="text-sm text-neutral-400">Avaliações pendentes</p>
          <p className="mt-1 text-3xl font-bold text-neon">{pendingComments.v}</p>
          <p className="mt-1 text-xs text-neutral-500">Moderar avaliações →</p>
        </Link>
        <Link
          href="/admin/produtos"
          className="rounded-xl border border-line bg-surface p-5 transition-colors hover:border-neon"
        >
          <p className="text-sm text-neutral-400">Catálogo</p>
          <p className="mt-1 font-semibold text-neon">Gerenciar produtos →</p>
        </Link>
      </div>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Últimas reservas</h2>
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface text-neutral-400">
              <tr>
                <th className="p-3">Nome</th>
                <th className="p-3">Instagram</th>
                <th className="p-3">Total</th>
                <th className="p-3">Data</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((x) => (
                <tr key={x.id} className="border-t border-line">
                  <td className="p-3">{x.buyerName}</td>
                  <td className="p-3">{x.buyerInstagram}</td>
                  <td className="p-3">{formatBRL(x.totalCents)}</td>
                  <td className="p-3 text-neutral-400">{formatDateTime(x.createdAt)}</td>
                </tr>
              ))}
              {recent.length === 0 && (
                <tr>
                  <td colSpan={4} className="p-4 text-neutral-500">
                    Nenhuma reserva ainda.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
