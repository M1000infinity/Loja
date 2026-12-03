import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { categories } from "@/db/schema";
import { getCsrfToken } from "@/lib/csrf";
import { requireOwner } from "@/lib/auth";
import MediaUploader from "@/components/admin/MediaUploader";

export default async function AdminCategories({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; error?: string; ok?: string }>;
}) {
  const { edit, error, ok } = await searchParams;
  await requireOwner();
  const csrf = await getCsrfToken();
  const list = await db.select().from(categories).orderBy(asc(categories.displayOrder));
  const editing =
    edit && /^[0-9a-f-]{36}$/i.test(edit)
      ? (await db.select().from(categories).where(eq(categories.id, edit)).limit(1))[0]
      : undefined;

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">Categorias</h1>
      {error && <p className="rounded-lg border border-red-900 p-3 text-sm text-red-400">{error}</p>}
      {ok && (
        <p className="rounded-lg border border-neon/40 bg-neon/5 p-3 text-sm text-neon">{ok}</p>
      )}

      <form
        key={editing?.id ?? "new"}
        method="post"
        action="/api/admin/categorias"
        className="grid gap-4 rounded-xl border border-line bg-surface p-5 sm:grid-cols-2"
      >
        <h2 className="font-semibold sm:col-span-2">
          {editing ? "Editar categoria" : "Nova categoria"}
        </h2>
        <input type="hidden" name="csrf" value={csrf} />
        <input type="hidden" name="intent" value="save" />
        <input type="hidden" name="id" defaultValue={editing?.id} />
        <input name="name" placeholder="Nome *" required className="input" defaultValue={editing?.name} />
        <input name="slug" placeholder="Slug (opcional)" className="input" defaultValue={editing?.slug} />
<div className="rounded-xl border border-line bg-background/40 p-4 sm:col-span-2">
          <MediaUploader
            csrf={csrf}
            name="imageUrl"
            accept="image"
            multiple={false}
            label="Imagem da categoria"
            hint="Envie uma imagem do seu computador. Links externos não são aceitos."
            initial={editing?.imageUrl ? [editing.imageUrl] : []}
          />
        </div>
        <input name="displayOrder" type="number" placeholder="Ordem" className="input" defaultValue={editing?.displayOrder ?? 0} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="isActive" defaultChecked={editing?.isActive ?? true} /> Ativa
        </label>
        <div className="flex gap-2 sm:col-span-2">
          <button className="btn">{editing ? "Salvar" : "Criar"}</button>
          {editing && (
            <Link href="/admin/categorias" className="btn btn-ghost">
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
              <th className="p-3">Slug</th>
              <th className="p-3">Ordem</th>
              <th className="p-3">Ativa</th>
              <th className="p-3" />
            </tr>
          </thead>
          <tbody>
            {list.map((c) => (
              <tr key={c.id} className="border-t border-line">
                <td className="p-3">{c.name}</td>
                <td className="p-3 text-neutral-400">{c.slug}</td>
                <td className="p-3">{c.displayOrder}</td>
                <td className="p-3">{c.isActive ? "Sim" : "Não"}</td>
                <td className="flex justify-end gap-2 p-3">
                  <Link href={`/admin/categorias?edit=${c.id}`} className="btn btn-ghost !px-3 !py-1.5">
                    Editar
                  </Link>
                  <form method="post" action="/api/admin/categorias">
                    <input type="hidden" name="csrf" value={csrf} />
                    <input type="hidden" name="intent" value="delete" />
                    <input type="hidden" name="id" value={c.id} />
                    <button className="btn btn-danger !px-3 !py-1.5">Excluir</button>
                  </form>
                </td>
              </tr>
            ))}
            {list.length === 0 && (
              <tr>
                <td colSpan={5} className="p-4 text-neutral-500">
                  Nenhuma categoria.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
