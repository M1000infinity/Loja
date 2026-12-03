import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { coupons } from "@/db/schema";
import { getCsrfToken } from "@/lib/csrf";
import { requireOwner } from "@/lib/auth";
import { formatBRL, formatDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";

function toLocalInput(value: Date | null) {
  if (!value) return "";
  const d = new Date(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

export default async function AdminCoupons({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; error?: string; ok?: string }>;
}) {
  await requireOwner();
  const { edit, error, ok } = await searchParams;
  const csrf = await getCsrfToken();
  const list = await db.select().from(coupons).orderBy(desc(coupons.createdAt));
  const editing =
    edit && /^[0-9a-f-]{36}$/i.test(edit)
      ? (await db.select().from(coupons).where(eq(coupons.id, edit)).limit(1))[0]
      : undefined;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Cupons</h1>
        <p className="text-sm text-neutral-500">
          Crie cupons de desconto para o cliente aplicar no checkout.
        </p>
      </div>
      {error && <p className="rounded-lg border border-red-900 p-3 text-sm text-red-400">{error}</p>}
      {ok && (
        <p className="rounded-lg border border-neon/40 bg-neon/5 p-3 text-sm text-neon">{ok}</p>
      )}

      <form
        key={editing?.id ?? "new"}
        method="post"
        action="/api/admin/cupons"
        className="grid gap-4 rounded-xl border border-line bg-surface p-5 sm:grid-cols-2"
      >
        <h2 className="font-semibold sm:col-span-2">
          {editing ? "Editar cupom" : "Novo cupom"}
        </h2>
        <input type="hidden" name="csrf" value={csrf} />
        <input type="hidden" name="intent" value="save" />
        {editing && <input type="hidden" name="id" value={editing.id} />}

        <label className="block text-sm">
          <span className="mb-1 block text-neutral-400">Código *</span>
          <input
            name="code"
            required
            maxLength={32}
            className="input uppercase"
            placeholder="EX.: BEMVINDO10"
            defaultValue={editing?.code ?? ""}
          />
        </label>

        <label className="block text-sm">
          <span className="mb-1 block text-neutral-400">Descrição (opcional)</span>
          <input
            name="description"
            maxLength={160}
            className="input"
            placeholder="Ex.: desconto de boas-vindas"
            defaultValue={editing?.description ?? ""}
          />
        </label>

        <label className="block text-sm">
          <span className="mb-1 block text-neutral-400">Tipo de desconto</span>
          <select
            name="discountType"
            className="input"
            defaultValue={editing?.discountType ?? "percent"}
          >
            <option value="percent">Percentual (%)</option>
            <option value="fixed">Valor fixo (R$)</option>
          </select>
        </label>

        <label className="block text-sm">
          <span className="mb-1 block text-neutral-400">
            Valor (percentual ou R$) *
          </span>
          <input
            name="discountValue"
            required
            className="input"
            placeholder="Ex.: 10 ou 15,00"
            defaultValue={
              editing
                ? editing.discountType === "fixed"
                  ? (editing.discountValue / 100).toFixed(2).replace(".", ",")
                  : editing.discountValue
                : ""
            }
          />
        </label>

        <label className="block text-sm">
          <span className="mb-1 block text-neutral-400">Subtotal mínimo (opcional)</span>
          <input
            name="minSubtotal"
            className="input"
            placeholder="Ex.: 50,00"
            defaultValue={
              editing && editing.minSubtotalCents
                ? (editing.minSubtotalCents / 100).toFixed(2).replace(".", ",")
                : ""
            }
          />
        </label>

        <label className="block text-sm">
          <span className="mb-1 block text-neutral-400">Limite de usos (opcional)</span>
          <input
            name="maxUses"
            type="number"
            min={1}
            className="input"
            placeholder="Sem limite"
            defaultValue={editing?.maxUses ?? ""}
          />
        </label>

        <label className="block text-sm">
          <span className="mb-1 block text-neutral-400">Início (opcional)</span>
          <input
            name="startsAt"
            type="datetime-local"
            className="input"
            defaultValue={toLocalInput(editing?.startsAt ?? null)}
          />
        </label>

        <label className="block text-sm">
          <span className="mb-1 block text-neutral-400">Validade final (opcional)</span>
          <input
            name="expiresAt"
            type="datetime-local"
            className="input"
            defaultValue={toLocalInput(editing?.expiresAt ?? null)}
          />
        </label>

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="isActive"
            defaultChecked={editing?.isActive ?? true}
          />
          Ativo
        </label>

        <div className="flex gap-2 sm:col-span-2">
          <button className="btn">{editing ? "Salvar cupom" : "Criar cupom"}</button>
          {editing && (
            <Link href="/admin/cupons" className="btn btn-ghost">
              Cancelar
            </Link>
          )}
        </div>
      </form>

      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface text-neutral-400">
            <tr>
              <th className="p-3">Código</th>
              <th className="p-3">Desconto</th>
              <th className="p-3">Mínimo</th>
              <th className="p-3">Usos</th>
              <th className="p-3">Validade</th>
              <th className="p-3">Status</th>
              <th className="p-3" />
            </tr>
          </thead>
          <tbody>
            {list.map((c) => (
              <tr key={c.id} className="border-t border-line align-top">
                <td className="p-3">
                  <span className="font-mono font-semibold text-neon">{c.code}</span>
                  {c.description && (
                    <div className="text-xs text-neutral-500">{c.description}</div>
                  )}
                </td>
                <td className="p-3">
                  {c.discountType === "percent"
                    ? `${c.discountValue}%`
                    : formatBRL(c.discountValue)}
                </td>
                <td className="p-3">
                  {c.minSubtotalCents ? formatBRL(c.minSubtotalCents) : "—"}
                </td>
                <td className="p-3">
                  {c.usedCount}
                  {c.maxUses ? ` / ${c.maxUses}` : ""}
                </td>
                <td className="p-3 text-xs text-neutral-400">
                  {c.expiresAt ? `Até ${formatDateTime(c.expiresAt)}` : "Sem validade"}
                </td>
                <td className="p-3">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs ${
                      c.isActive
                        ? "bg-neon/15 text-neon"
                        : "bg-neutral-700/40 text-neutral-400"
                    }`}
                  >
                    {c.isActive ? "Ativo" : "Inativo"}
                  </span>
                </td>
                <td className="p-3">
                  <div className="flex flex-wrap justify-end gap-2">
                    <Link
                      href={`/admin/cupons?edit=${c.id}`}
                      className="btn btn-ghost !px-3 !py-1.5"
                    >
                      Editar
                    </Link>
                    <form method="post" action="/api/admin/cupons">
                      <input type="hidden" name="csrf" value={csrf} />
                      <input type="hidden" name="intent" value="toggle" />
                      <input type="hidden" name="id" value={c.id} />
                      <input
                        type="hidden"
                        name="active"
                        value={c.isActive ? "0" : "1"}
                      />
                      <button className="btn btn-ghost !px-3 !py-1.5">
                        {c.isActive ? "Desativar" : "Ativar"}
                      </button>
                    </form>
                    <form method="post" action="/api/admin/cupons">
                      <input type="hidden" name="csrf" value={csrf} />
                      <input type="hidden" name="intent" value="delete" />
                      <input type="hidden" name="id" value={c.id} />
                      <button className="btn btn-danger !px-3 !py-1.5">Excluir</button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
            {list.length === 0 && (
              <tr>
                <td colSpan={7} className="p-4 text-neutral-500">
                  Nenhum cupom criado.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
