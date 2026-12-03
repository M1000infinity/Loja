import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { productComments, products } from "@/db/schema";
import { requireOwner } from "@/lib/auth";
import { getCsrfToken } from "@/lib/csrf";
import { formatDateTime } from "@/lib/format";
import Stars from "@/components/reviews/Stars";

export const dynamic = "force-dynamic";

export default async function AdminComments({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  await requireOwner();
  const { error, ok } = await searchParams;
  const csrf = await getCsrfToken();
  const rows = await db
    .select({ c: productComments, productName: products.name, productSlug: products.slug })
    .from(productComments)
    .leftJoin(products, eq(productComments.productId, products.id))
    .orderBy(desc(productComments.createdAt))
    .limit(300);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Avaliações</h1>
        <p className="text-sm text-neutral-500">
          As avaliações dos clientes chegam pendentes. Aprove para exibir a nota e o
          comentário na página do produto ou exclua.
        </p>
      </div>
      {error && (
        <p className="rounded-lg border border-red-900 p-3 text-sm text-red-400">{error}</p>
      )}
      {ok && (
        <p className="rounded-lg border border-neon/40 bg-neon/5 p-3 text-sm text-neon">
          {ok}
        </p>
      )}

      <div className="space-y-3">
        {rows.map(({ c, productName, productSlug }) => (
          <article key={c.id} className="rounded-xl border border-line bg-surface p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-semibold">
                  {c.authorName}{" "}
                  <span className="text-xs font-normal text-neutral-500">
                    em{" "}
                    {productSlug ? (
                      <a
                        href={`/produto/${productSlug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-neon hover:underline"
                      >
                        {productName}
                      </a>
                    ) : (
                      "produto removido"
                    )}
                  </span>
                </p>
                <p className="text-xs text-neutral-500">{formatDateTime(c.createdAt)}</p>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  c.isApproved
                    ? "bg-neon/15 text-neon"
                    : "bg-amber-400/15 text-amber-300"
                }`}
              >
                {c.isApproved ? "Publicado" : "Pendente"}
              </span>
            </div>
            {c.rating ? <div className="mt-2"><Stars value={c.rating} size={14} /></div> : null}
            <p className="mt-2 whitespace-pre-line text-sm text-neutral-300">{c.content}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <form method="post" action="/api/admin/comentarios">
                <input type="hidden" name="csrf" value={csrf} />
                <input type="hidden" name="id" value={c.id} />
                <input
                  type="hidden"
                  name="intent"
                  value={c.isApproved ? "hide" : "approve"}
                />
                <button className="btn btn-ghost !px-3 !py-1.5">
                  {c.isApproved ? "Ocultar" : "Aprovar"}
                </button>
              </form>
              <form method="post" action="/api/admin/comentarios">
                <input type="hidden" name="csrf" value={csrf} />
                <input type="hidden" name="id" value={c.id} />
                <input type="hidden" name="intent" value="delete" />
                <button className="btn btn-danger !px-3 !py-1.5">Excluir</button>
              </form>
            </div>
          </article>
        ))}
        {rows.length === 0 && (
          <p className="rounded-xl border border-line p-4 text-sm text-neutral-500">
            Nenhum comentário recebido.
          </p>
        )}
      </div>
    </div>
  );
}
