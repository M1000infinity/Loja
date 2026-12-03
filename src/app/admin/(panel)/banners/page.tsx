import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { getCsrfToken } from "@/lib/csrf";
import { findBanner, listAllBanners } from "@/lib/banners";
import BannerForm from "@/components/admin/BannerForm";

export const dynamic = "force-dynamic";

export default async function AdminBanners({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; error?: string; ok?: string }>;
}) {
  await requireOwner();
  const { edit, error, ok } = await searchParams;
  const csrf = await getCsrfToken();
  const list = await listAllBanners();
  const editing = edit ? await findBanner(edit) : null;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Banners</h1>
        <p className="text-sm text-neutral-500">
          Imagens do carrossel da página inicial. Você define a ordem, o texto, o botão e se o
          banner está visível. Com mais de um banner ativo, o carrossel troca sozinho.
        </p>
      </div>

      {error && <p className="rounded-lg border border-red-900 p-3 text-sm text-red-400">{error}</p>}
      {ok && <p className="rounded-lg border border-neon/40 bg-neon/5 p-3 text-sm text-neon">{ok}</p>}

      <BannerForm
        key={editing?.id ?? "new"}
        csrf={csrf}
        banner={
          editing
            ? {
                id: editing.id,
                title: editing.title,
                subtitle: editing.subtitle,
                imageUrl: editing.imageUrl,
                ctaLabel: editing.ctaLabel,
                ctaHref: editing.ctaHref,
                displayOrder: editing.displayOrder,
                isActive: editing.isActive,
              }
            : undefined
        }
      />

      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface text-neutral-400">
            <tr>
              <th className="p-3">Imagem</th>
              <th className="p-3">Título</th>
              <th className="p-3">Ordem</th>
              <th className="p-3">Visível</th>
              <th className="p-3" />
            </tr>
          </thead>
          <tbody>
            {list.map((b) => (
              <tr key={b.id} className="border-t border-line align-middle">
                <td className="p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={b.imageUrl}
                    alt=""
                    loading="lazy"
                    className="h-12 w-24 rounded-lg border border-line object-cover"
                  />
                </td>
                <td className="p-3">
                  <div>{b.title}</div>
                  {b.subtitle && <div className="text-xs text-neutral-500">{b.subtitle}</div>}
                </td>
                <td className="p-3">{b.displayOrder}</td>
                <td className="p-3">
                  <span className={b.isActive ? "text-neon" : "text-neutral-500"}>
                    {b.isActive ? "Sim" : "Não"}
                  </span>
                </td>
                <td className="p-3">
                  <div className="flex justify-end gap-2">
                    <Link href={`/admin/banners?edit=${b.id}`} className="btn btn-ghost !px-3 !py-1.5">
                      Editar
                    </Link>
                    <form method="post" action="/api/admin/banners">
                      <input type="hidden" name="csrf" value={csrf} />
                      <input type="hidden" name="intent" value="toggle" />
                      <input type="hidden" name="id" value={b.id} />
                      <input type="hidden" name="active" value={b.isActive ? "0" : "1"} />
                      <button className="btn btn-ghost !px-3 !py-1.5">
                        {b.isActive ? "Ocultar" : "Mostrar"}
                      </button>
                    </form>
                    <form method="post" action="/api/admin/banners">
                      <input type="hidden" name="csrf" value={csrf} />
                      <input type="hidden" name="intent" value="delete" />
                      <input type="hidden" name="id" value={b.id} />
                      <button className="btn btn-danger !px-3 !py-1.5">Excluir</button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
            {list.length === 0 && (
              <tr>
                <td colSpan={5} className="p-4 text-neutral-500">
                  Nenhum banner cadastrado. Sem banners, a página inicial usa o banner padrão.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
