import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { getMetrics } from "@/lib/metrics";
import { formatBRL } from "@/lib/format";

export const dynamic = "force-dynamic";

function Metric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-5">
      <p className="text-sm text-neutral-400">{label}</p>
      <p className="mt-1 text-2xl font-bold text-neon">{value}</p>
      {hint && <p className="mt-1 text-xs text-neutral-500">{hint}</p>}
    </div>
  );
}

function Table({
  title,
  rows,
  columns,
}: {
  title: string;
  rows: { id: string; name: string; values: (string | number)[] }[];
  columns: string[];
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-line">
      <h2 className="border-b border-line bg-surface px-4 py-3 font-semibold">{title}</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-neutral-500">
            <tr>
              <th className="px-4 py-2">Produto</th>
              {columns.map((c) => (
                <th key={c} className="px-4 py-2 text-right">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-line">
                <td className="px-4 py-2.5">{r.name}</td>
                {r.values.map((v, i) => (
                  <td key={i} className="px-4 py-2.5 text-right text-neutral-300">
                    {v}
                  </td>
                ))}
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={columns.length + 1} className="px-4 py-4 text-neutral-500">
                  Sem dados neste período.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default async function MetricsPage({
  searchParams,
}: {
  searchParams: Promise<{ dias?: string }>;
}) {
  await requireOwner();
  const { dias } = await searchParams;
  const days = [7, 30, 90].includes(Number(dias)) ? Number(dias) : 30;
  const m = await getMetrics(days);
  const maxDaily = Math.max(1, ...m.daily.map((d) => d.total));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Métricas</h1>
          <p className="text-sm text-neutral-500">
            Funil e vendas dos últimos {days} dias. Eventos internos, sem dados pessoais.
          </p>
        </div>
        <div className="flex gap-2 text-sm">
          {[7, 30, 90].map((d) => (
            <Link
              key={d}
              href={`/admin/metricas?dias=${d}`}
              className={`rounded-lg border px-3 py-1.5 ${
                d === days
                  ? "border-neon bg-neon/10 text-neon"
                  : "border-line text-neutral-400 hover:text-white"
              }`}
            >
              {d} dias
            </Link>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="Vendas confirmadas" value={String(m.confirmed.count)} hint={formatBRL(m.confirmed.revenue)} />
        <Metric label="Ticket médio" value={formatBRL(m.averageTicket)} hint="Somente vendas confirmadas" />
        <Metric label="Pendentes" value={String(m.pending.count)} hint={formatBRL(m.pending.revenue)} />
        <Metric label="Canceladas" value={String(m.cancelled.count)} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="Produtos vistos" value={String(m.events.view_item ?? 0)} />
        <Metric label="Adições ao carrinho" value={String(m.events.add_to_cart ?? 0)} hint={`${m.viewToCart}% das visualizações`} />
        <Metric label="Inícios de checkout" value={String(m.events.begin_checkout ?? 0)} />
        <Metric label="Reservas criadas" value={String(m.events.reservation_created ?? 0)} hint={`${m.cartToReservation}% das adições`} />
      </div>

      <section className="rounded-xl border border-line bg-surface p-5">
        <h2 className="font-semibold">Reservas por dia</h2>
        <div className="mt-4 flex h-36 items-end gap-1">
          {m.daily.map((d) => (
            <div key={d.day} className="group relative flex-1">
              <div
                className="mx-auto w-full max-w-8 rounded-t bg-neon/70 transition-colors group-hover:bg-neon"
                style={{ height: `${Math.max(4, (d.total / maxDaily) * 100)}%` }}
                title={`${d.day}: ${d.total}`}
              />
              <span className="pointer-events-none absolute -top-6 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded bg-black px-1.5 py-0.5 text-[10px] group-hover:block">
                {d.total} em {d.day.slice(8, 10)}/{d.day.slice(5, 7)}
              </span>
            </div>
          ))}
          {m.daily.length === 0 && (
            <p className="text-sm text-neutral-500">Sem reservas no período.</p>
          )}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Table
          title="Mais vistos"
          columns={["Visualizações"]}
          rows={m.topViewed.map((p) => ({ id: p.id, name: p.name, values: [p.total] }))}
        />
        <Table
          title="Mais adicionados ao carrinho"
          columns={["Adições"]}
          rows={m.topAdded.map((p) => ({ id: p.id, name: p.name, values: [p.total] }))}
        />
        <Table
          title="Mais vendidos (confirmados)"
          columns={["Unidades", "Receita"]}
          rows={m.topSold.map((p) => ({
            id: p.id,
            name: p.name,
            values: [p.quantity, formatBRL(p.revenue)],
          }))}
        />
        <section className="rounded-xl border border-line bg-surface p-5 text-sm text-neutral-400">
          <h2 className="font-semibold text-white">Como ler</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li>Produtos vistos e adições ao carrinho começam a ser contados a partir de agora.</li>
            <li>Reservas criadas inclui pedidos pendentes, confirmados e cancelados.</li>
            <li>Receita considera somente vendas marcadas como confirmadas no admin.</li>
            <li>O ticket médio usa o valor final com desconto e frete grátis.</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
