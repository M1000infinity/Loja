import Link from "next/link";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { categories, products } from "@/db/schema";
import { formatBRL, formatDate, parseLines, STOCK_LABEL } from "@/lib/format";
import { getCsrfToken } from "@/lib/csrf";
import { requireAdmin, isOwner } from "@/lib/auth";
import MediaUploader from "@/components/admin/MediaUploader";

export const dynamic = "force-dynamic";

export default async function AdminProducts({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; error?: string; ok?: string }>;
}) {
  const user = await requireAdmin();
  const owner = isOwner(user);
  const { edit, error, ok } = await searchParams;
  const csrf = await getCsrfToken();
  const [list, cats] = await Promise.all([
    db
      .select({ p: products, categoryName: categories.name })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .orderBy(desc(products.createdAt)),
    db.select().from(categories).orderBy(asc(categories.displayOrder)),
  ]);

  // A equipe só cadastra produtos novos; edição de produto existente é do owner.
  const requestedEdit = owner && edit ? list.find((x) => x.p.id === edit)?.p : undefined;
  const editing = requestedEdit;
  const gallery = parseLines(editing?.gallery);
  // A equipe pode cadastrar novos produtos, mas não abrir produtos existentes.
  const editBlocked = !owner && !!edit;
  const showForm = !editBlocked;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Produtos</h1>
        <p className="text-sm text-neutral-500">
          {owner
            ? "Cadastre, edite, publique e remova produtos da loja."
            : "Você pode cadastrar novos produtos com fotos. Publicação, edição e remoção ficam com o admin principal."}
        </p>
      </div>

      {error && (
        <p className="rounded-lg border border-red-900 p-3 text-sm text-red-400">{error}</p>
      )}
      {ok && (
        <p className="rounded-lg border border-neon/40 bg-neon/5 p-3 text-sm text-neon">{ok}</p>
      )}

      {!owner && (
        <p className="rounded-lg border border-line bg-surface p-3 text-sm text-neutral-400">
          Os produtos que você cadastra entram <b className="text-white">despublicados</b> e
          aparecem na loja depois que o admin principal publicar.
        </p>
      )}

      {showForm && (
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

          <input
            name="name"
            placeholder="Nome *"
            required
            maxLength={120}
            className="input"
            defaultValue={editing?.name}
          />
          <input
            name="slug"
            placeholder="Slug (opcional)"
            maxLength={120}
            className="input"
            defaultValue={editing?.slug}
          />
          <select name="categoryId" className="input" defaultValue={editing?.categoryId ?? ""}>
            <option value="">Sem categoria</option>
            {cats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <label className="block text-sm">
            <span className="mb-1 block text-neutral-400">Preço atual (Por) *</span>
            <input
              name="price"
              placeholder="Ex.: 179,00"
              required
              inputMode="decimal"
              className="input"
              defaultValue={
                editing ? (editing.priceCents / 100).toFixed(2).replace(".", ",") : ""
              }
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-neutral-400">Preço anterior (De)</span>
            <input
              name="compareAtPrice"
              placeholder="Ex.: 200,00 (opcional)"
              inputMode="decimal"
              className="input"
              defaultValue={
                editing?.compareAtPriceCents
                  ? (editing.compareAtPriceCents / 100).toFixed(2).replace(".", ",")
                  : ""
              }
            />
            <span className="mt-1 block text-xs text-neutral-500">
              Deixe vazio para não exibir desconto. O valor precisa ser maior que o
              preço atual.
            </span>
          </label>
          <input
            name="variant"
            placeholder="Variantes (separadas por vírgula)"
            maxLength={200}
            className="input sm:col-span-2"
            defaultValue={editing?.variant ?? ""}
          />

          <div className="rounded-xl border border-line bg-background/40 p-4 sm:col-span-2">
            <MediaUploader
              csrf={csrf}
              name="imageUrl"
              accept="image"
              multiple={false}
              label="Foto principal"
              hint="Envie uma foto do celular ou computador (JPG, PNG, WEBP · até 8 MB)."
              initial={editing?.imageUrl ? [editing.imageUrl] : []}
            />
          </div>

          <div className="rounded-xl border border-line bg-background/40 p-4 sm:col-span-2">
            <MediaUploader
              csrf={csrf}
              name="gallery"
              accept="image"
              label="Fotos da galeria"
              hint="Pode escolher várias de uma vez."
              initial={gallery}
            />
          </div>

          {owner && (
            <div className="rounded-xl border border-line bg-background/40 p-4 sm:col-span-2">
              <MediaUploader
                csrf={csrf}
                name="videoUrl"
                accept="video"
                multiple={false}
                label="Vídeo do produto"
                hint="MP4, WEBM ou MOV · até 60 MB. Aparece na página do produto."
                initial={editing?.videoUrl ? [editing.videoUrl] : []}
              />
            </div>
          )}

<label className="block text-sm">
            <span className="mb-1 block text-neutral-400">Quantidade em estoque *</span>
            <input
              name="stockQuantity"
              type="number"
              min={0}
              max={99999}
              required
              className="input"
              defaultValue={editing?.stockQuantity ?? 1}
            />
            <span className="mt-1 block text-xs text-neutral-500">
              0 marca o produto como esgotado. A baixa acontece a cada reserva.
            </span>
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-neutral-400">Situação</span>
            <select name="stockStatus" className="input" defaultValue={editing?.stockStatus ?? "available"}>
              <option value="available">Disponível</option>
              <option value="preorder">Em breve (pré-venda)</option>
              <option value="sold_out">Esgotado</option>
            </select>
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-neutral-400">Previsão (pré-venda)</span>
            <input
              name="expectedDate"
              type="date"
              className="input"
              defaultValue={editing?.expectedDate ?? ""}
            />
          </label>
          <textarea
            name="description"
            placeholder="Descrição"
            rows={3}
            maxLength={5000}
            className="input sm:col-span-2"
            defaultValue={editing?.description ?? ""}
          />
          <textarea
            name="specs"
            placeholder="Especificações (uma por linha)"
            rows={3}
            maxLength={3000}
            className="input sm:col-span-2"
            defaultValue={editing?.specs ?? ""}
          />

          {owner && (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="isActive"
                defaultChecked={editing ? !!editing.isActive : true}
              />
              Publicado (visível na loja)
            </label>
          )}

          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <button className="btn">
              {editing ? "Salvar" : owner ? "Criar produto" : "Enviar produto para revisão"}
            </button>
            {editing && (
              <Link href="/admin/produtos" className="btn btn-ghost">
                Cancelar
              </Link>
            )}
          </div>
        </form>
      )}

      {!showForm && (
        <p className="rounded-lg border border-line bg-surface p-3 text-sm text-neutral-400">
          A edição de produtos existentes é exclusiva do admin principal.{" "}
          <Link href="/admin/produtos" className="text-neon">
            Cadastrar um novo produto
          </Link>
          .
        </p>
      )}

      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface text-neutral-400">
            <tr>
              <th className="p-3">Foto</th>
              <th className="p-3">Nome</th>
              <th className="p-3">Categoria</th>
              <th className="p-3">Preço</th>
              <th className="p-3">Estoque</th>
              <th className="p-3">Status</th>
              <th className="p-3">Publicado</th>
              {owner && <th className="p-3" />}
            </tr>
          </thead>
          <tbody>
            {list.map(({ p, categoryName }) => (
              <tr key={p.id} className="border-t border-line align-top">
                <td className="p-3">
                  {p.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={p.imageUrl}
                      alt=""
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="h-12 w-12 rounded-lg border border-line object-cover"
                    />
                  ) : (
                    <span className="flex h-12 w-12 items-center justify-center rounded-lg border border-dashed border-line text-[10px] text-neutral-600">
                      sem foto
                    </span>
                  )}
                </td>
                <td className="p-3">
                  {p.name}
                  {p.videoUrl && (
                    <span className="ml-2 rounded bg-neon/10 px-1.5 py-0.5 text-[10px] text-neon">
                      vídeo
                    </span>
                  )}
                </td>
                <td className="p-3 text-neutral-400">{categoryName ?? "—"}</td>
                <td className="p-3">
                  {p.compareAtPriceCents && p.compareAtPriceCents > p.priceCents && (
                    <span className="block text-xs text-neutral-500 line-through">
                      {formatBRL(p.compareAtPriceCents)}
                    </span>
                  )}
                  <span className="font-semibold text-neon">{formatBRL(p.priceCents)}</span>
                  {p.compareAtPriceCents && p.compareAtPriceCents > p.priceCents && (
                    <span className="ml-2 rounded-full bg-emerald-400/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                      −{Math.round(((p.compareAtPriceCents - p.priceCents) / p.compareAtPriceCents) * 100)}%
                    </span>
                  )}
                </td>
                <td className="p-3">
                  <span className={p.stockQuantity > 0 ? "text-neon" : "text-red-400"}>
                    {p.stockQuantity}
                  </span>
                </td>
                <td className="p-3">{STOCK_LABEL[p.stockStatus ?? "available"]}</td>
                <td className="p-3">
                  <span className={p.isActive ? "text-neon" : "text-amber-400"}>
                    {p.isActive ? "Sim" : "Não"}
                  </span>
                  {p.expectedDate && (
                    <div className="text-xs text-neutral-500">
                      previsão {formatDate(p.expectedDate)}
                    </div>
                  )}
                </td>
                {owner && (
                  <td className="p-3">
                    <div className="flex justify-end gap-2">
                      <Link
                        href={`/admin/produtos?edit=${p.id}`}
                        className="btn btn-ghost !px-3 !py-1.5"
                      >
                        Editar
                      </Link>
                      <form method="post" action="/api/admin/produtos">
                        <input type="hidden" name="csrf" value={csrf} />
                        <input type="hidden" name="intent" value="publish" />
                        <input type="hidden" name="id" value={p.id} />
                        <input type="hidden" name="active" value={p.isActive ? "0" : "1"} />
                        <button className="btn btn-ghost !px-3 !py-1.5">
                          {p.isActive ? "Despublicar" : "Publicar"}
                        </button>
                      </form>
                      <form method="post" action="/api/admin/produtos">
                        <input type="hidden" name="csrf" value={csrf} />
                        <input type="hidden" name="intent" value="delete" />
                        <input type="hidden" name="id" value={p.id} />
                        <button className="btn btn-danger !px-3 !py-1.5">Excluir</button>
                      </form>
                    </div>
                  </td>
                )}
              </tr>
            ))}
            {list.length === 0 && (
              <tr>
                <td colSpan={owner ? 8 : 7} className="p-4 text-neutral-500">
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
