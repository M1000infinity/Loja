import Link from "next/link";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { categories, products } from "@/db/schema";
import { formatBRL, formatDate, STOCK_LABEL } from "@/lib/format";
import { getCsrfToken } from "@/lib/csrf";

export default async function AdminProducts({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; error?: string }>;
}) {
  const { edit, error } = await searchParams;
  const csrf = await getCsrfToken();
  const [list, cats] = await Promise.all([
    db
      .select({ p: products, categoryName: categories.name })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .orderBy(desc(products.createdAt)),
    db.select().from(categories).orderBy(asc(categories.displayOrder)),
  ]);
  const editing = edit ? list.find((x) => x.p.id === edit)?.p : undefined;

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">Produtos</h1>
      {error && <p className="rounded-lg border border-red-900 p-3 text-sm text-red-400">{error}</p>}

      <form
        key={editing?.id ?? "new"}
        method="post"
        action="/api/admin/produtos"
        className="grid gap-4 rounded-xl border border-line bg-surface p-5 sm:grid-cols-2"
      >
        <h2 className="font-semibold sm:col-span-2">
          {editing ? "Editar produto" : "Novo produto"}
        </h2>
        <input type="hidden" name="csrf" value={csrf} />
        <input type="hidden" name="intent" value="save" />
        <input type="hidden" name="id" defaultValue={editing?.id} />
        <input name="name" placeholder="Nome *" required className="input" defaultValue={editing?.name} />
        <input name="slug" placeholder="Slug (opcional)" className="input" defaultValue={editing?.slug} />
        <select name="categoryId" className="input" defaultValue={editing?.categoryId ?? ""}>
          <option value="">Sem categoria</option>
          {cats.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <input
          name="price"
          placeholder="Preço em R$ * (ex.: 99,90)"
          required
          className="input"
          defaultValue={editing ? (editing.priceCents / 100).toFixed(2).replace(".", ",") : ""}
        />
        <input name="variant" placeholder="Variantes (separadas por vírgula)" className="input" defaultValue={editing?.variant ?? ""} />
        <input name="imageUrl" placeholder="URL da imagem principal" className="input" defaultValue={editing?.imageUrl ?? ""} />
        <textarea name="gallery" placeholder="Imagens extras da galeria (uma URL por linha)" rows={2} className="input sm:col-span-2" defaultValue={editing?.gallery ?? ""} />
        <select name="stockStatus" className="input" defaultValue={editing?.stockStatus ?? "available"}>
          <option value="available">Disponível</option>
          <option value="preorder">Em breve (pré-venda)</option>
          <option value="sold_out">Esgotado</option>
        </select>
        <input name="expectedDate" type="date" className="input" defaultValue={editing?.expectedDate ?? ""} />
        <textarea name="description" placeholder="Descrição" rows={3} className="input sm:col-span-2" defaultValue={editing?.description ?? ""} />
        <textarea name="specs" placeholder="Especificações (uma por linha)" rows={3} className="input sm:col-span-2" defaultValue={editing?.specs ?? ""} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="isActive" defaultChecked={editing?.isActive ?? true} /> Ativo
        </label>
        <div className="flex gap-2 sm:col-span-2">
          <button className="btn">{editing ? "Salvar" : "Criar"}</button>
          {editing && (
            <Link href="/admin/produtos" className="btn btn-ghost">
              Cancelar
            </Link>
          )}
        </div>
      </form>

      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface text-neutral-400">
            <tr>
              <th className="p-3">Nome</th>
              <th className="p-3">Categoria</th>
              <th className="p-3">Preço</th>
              <th className="p-3">Status</th>
              <th className="p-3">Previsão</th>
              <th className="p-3">Ativo</th>
              <th className="p-3" />
            </tr>
          </thead>
          <tbody>
            {list.map(({ p, categoryName }) => (
              <tr key={p.id} className="border-t border-line">
                <td className="p-3">{p.name}</td>
                <td className="p-3 text-neutral-400">{categoryName ?? "—"}</td>
                <td className="p-3">{formatBRL(p.priceCents)}</td>
                <td className="p-3">{STOCK_LABEL[p.stockStatus ?? "available"]}</td>
                <td className="p-3 text-neutral-400">{formatDate(p.expectedDate) || "—"}</td>
                <td className="p-3">{p.isActive ? "Sim" : "Não"}</td>
                <td className="flex justify-end gap-2 p-3">
                  <Link href={`/admin/produtos?edit=${p.id}`} className="btn btn-ghost !px-3 !py-1.5">
                    Editar
                  </Link>
                  <form method="post" action="/api/admin/produtos">
                    <input type="hidden" name="csrf" value={csrf} />
                    <input type="hidden" name="intent" value="delete" />
                    <input type="hidden" name="id" value={p.id} />
                    <button className="btn btn-danger !px-3 !py-1.5">Excluir</button>
                  </form>
                </td>
              </tr>
            ))}
            {list.length === 0 && (
              <tr>
                <td colSpan={7} className="p-4 text-neutral-500">
                  Nenhum produto.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
