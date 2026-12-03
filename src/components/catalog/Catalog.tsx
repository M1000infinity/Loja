import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { ChevronLeft, ChevronRight, LayoutGrid, List } from "lucide-react";
import { db } from "@/db";
import { categories } from "@/db/schema";
import {
  LIMITS,
  SORTS,
  queryProducts,
  type CatalogQuery,
  type StockStatus,
} from "@/lib/catalog";
import { buildHref } from "@/lib/url";
import { STOCK_LABEL } from "@/lib/format";
import ProductCard from "@/components/ProductCard";
import Breadcrumb from "@/components/ui/Breadcrumb";
import AnimatedText from "@/components/motion/AnimatedText";
import FilterPanel from "./FilterPanel";
import SelectNav from "./SelectNav";

type Props = {
  basePath: string;
  title: string;
  description?: string;
  breadcrumb: { label: string; href?: string }[];
  query: CatalogQuery;
  categoryId?: string;
  activeCategorySlug?: string;
  /** Quando definido, o filtro de status fica travado (páginas Disponíveis / Em breve). */
  fixedStatus?: StockStatus;
};

const box = "rounded-2xl border border-line bg-surface p-5";
const sideTitle = "mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-neutral-500";

export default async function Catalog({
  basePath,
  title,
  description,
  breadcrumb,
  query,
  categoryId,
  activeCategorySlug,
  fixedStatus,
}: Props) {
  const [cats, { items, total, pages, page }] = await Promise.all([
    db
      .select({ id: categories.id, name: categories.name, slug: categories.slug })
      .from(categories)
      .where(eq(categories.isActive, true))
      .orderBy(asc(categories.displayOrder)),
    queryProducts(query, categoryId),
  ]);

  // Parâmetros preservados nos links (sem `page`).
  const current = {
    q: query.q,
    status: fixedStatus ? undefined : query.status,
    sort: query.sort === "recent" ? undefined : query.sort,
    limit: query.limit === LIMITS[0] ? undefined : query.limit,
    view: query.view === "grid" ? undefined : query.view,
    min: query.min,
    max: query.max,
  };
  const href = (over: Partial<Record<keyof typeof current | "page", string | number | undefined>> = {}) =>
    buildHref(basePath, { ...current, ...over });

  const hasFilters =
    !!query.q ||
    (!fixedStatus && !!query.status) ||
    query.min !== undefined ||
    query.max !== undefined;

  const from = total === 0 ? 0 : (page - 1) * query.limit + 1;
  const to = Math.min(page * query.limit, total);

  // Janela de páginas com reticências.
  const nums: (number | "…")[] = [];
  for (let p = 1; p <= pages; p++) {
    if (p === 1 || p === pages || Math.abs(p - page) <= 1) nums.push(p);
    else if (nums[nums.length - 1] !== "…") nums.push("…");
  }

  return (
    <div className="pb-4">
      <Breadcrumb items={breadcrumb} />

      <div className="pt-4">
        <AnimatedText as="h1" text={title} className="text-3xl font-bold sm:text-4xl" />
        {description && (
          <p data-reveal="fade" data-delay="0.2" className="mt-2 max-w-2xl text-neutral-400">
            {description}
          </p>
        )}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[260px_minmax(0,1fr)]">
        <FilterPanel>
          <div className="space-y-4">
            <div className={box}>
              <h2 className={sideTitle}>Categorias</h2>
              <ul className="space-y-1 text-sm">
                <li>
                  <Link
                    href="/produtos"
                    className={`block rounded-lg px-3 py-1.5 transition-colors hover:bg-white/5 ${
                      !activeCategorySlug && basePath === "/produtos"
                        ? "text-neon"
                        : "text-neutral-300"
                    }`}
                  >
                    Todas
                  </Link>
                </li>
                {cats.map((c) => (
                  <li key={c.id}>
                    <Link
                      href={`/categoria/${c.slug}`}
                      className={`block rounded-lg px-3 py-1.5 transition-colors hover:bg-white/5 ${
                        activeCategorySlug === c.slug ? "text-neon" : "text-neutral-300"
                      }`}
                    >
                      {c.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {!fixedStatus && (
              <div className={box}>
                <h2 className={sideTitle}>Disponibilidade</h2>
                <ul className="space-y-1 text-sm">
                  {([undefined, "available", "preorder", "sold_out"] as const).map((s) => (
                    <li key={s ?? "all"}>
                      <Link
                        href={href({ status: s, page: undefined })}
                        className={`block rounded-lg px-3 py-1.5 transition-colors hover:bg-white/5 ${
                          query.status === s ? "text-neon" : "text-neutral-300"
                        }`}
                      >
                        {s ? STOCK_LABEL[s] : "Todos"}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <form action={basePath} method="get" className={box}>
              <h2 className={sideTitle}>Preço (R$)</h2>
              {Object.entries({ ...current, min: undefined, max: undefined }).map(
                ([k, v]) =>
                  v !== undefined && <input key={k} type="hidden" name={k} value={String(v)} />,
              )}
              <div className="flex items-center gap-2">
                <input
                  name="min"
                  inputMode="decimal"
                  placeholder="Mín"
                  defaultValue={query.min}
                  className="input !px-3 !py-2"
                />
                <span className="text-neutral-600">–</span>
                <input
                  name="max"
                  inputMode="decimal"
                  placeholder="Máx"
                  defaultValue={query.max}
                  className="input !px-3 !py-2"
                />
              </div>
              <button className="btn mt-3 w-full !py-2">Filtrar</button>
            </form>

            {hasFilters && (
              <Link href={basePath} className="btn btn-ghost w-full !py-2 text-xs">
                Limpar filtros
              </Link>
            )}
          </div>
        </FilterPanel>

        <section aria-label="Produtos">
          <div
            data-reveal="fade"
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3"
          >
            <p className="text-sm text-neutral-400">
              {total} {total === 1 ? "produto" : "produtos"}
              {query.q && (
                <>
                  {" "}
                  para <span className="text-white">“{query.q}”</span>
                </>
              )}
            </p>
            <div className="flex items-center gap-3">
              <SelectNav
                label="Ordenar por"
                value={query.sort}
                options={SORTS.map((s) => ({
                  value: s.key,
                  label: s.label,
                  href: href({ sort: s.key === "recent" ? undefined : s.key, page: undefined }),
                }))}
              />
              <SelectNav
                label="Exibir"
                value={String(query.limit)}
                options={LIMITS.map((l) => ({
                  value: String(l),
                  label: String(l),
                  href: href({ limit: l === LIMITS[0] ? undefined : l, page: undefined }),
                }))}
              />
              <div className="flex overflow-hidden rounded-lg border border-line">
                <Link
                  href={href({ view: undefined, page })}
                  aria-label="Grade"
                  className={`p-2 transition-colors ${
                    query.view === "grid" ? "bg-neon text-[#1a1206]" : "text-neutral-400 hover:text-white"
                  }`}
                >
                  <LayoutGrid size={16} />
                </Link>
                <Link
                  href={href({ view: "list", page })}
                  aria-label="Lista"
                  className={`p-2 transition-colors ${
                    query.view === "list" ? "bg-neon text-[#1a1206]" : "text-neutral-400 hover:text-white"
                  }`}
                >
                  <List size={16} />
                </Link>
              </div>
            </div>
          </div>

          {items.length === 0 ? (
            <div data-reveal="" className="rounded-2xl border border-dashed border-line py-20 text-center">
              <p className="text-neutral-400">Nenhum produto encontrado.</p>
              {hasFilters && (
                <Link href={basePath} className="btn mt-5">
                  Limpar filtros
                </Link>
              )}
            </div>
          ) : (
            <div
              className={
                query.view === "list"
                  ? "flex flex-col gap-4"
                  : "grid grid-cols-2 gap-4 md:grid-cols-3"
              }
            >
              {items.map((p) => (
                <ProductCard key={p.id} product={p} layout={query.view} />
              ))}
            </div>
          )}

          {pages > 1 && (
            <nav
              aria-label="Paginação"
              data-reveal="fade"
              className="mt-10 flex flex-col items-center justify-between gap-4 sm:flex-row"
            >
              <p className="text-sm text-neutral-500">
                Mostrando {from} a {to} de {total} ({pages} páginas)
              </p>
              <ul className="flex items-center gap-1.5">
                <li>
                  {page > 1 ? (
                    <Link
                      href={href({ page: page - 1 })}
                      aria-label="Anterior"
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-line transition-colors hover:border-neon"
                    >
                      <ChevronLeft size={16} />
                    </Link>
                  ) : (
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-line text-neutral-700">
                      <ChevronLeft size={16} />
                    </span>
                  )}
                </li>
                {nums.map((n, i) => (
                  <li key={i}>
                    {n === "…" ? (
                      <span className="px-1 text-neutral-600">…</span>
                    ) : (
                      <Link
                        href={href({ page: n })}
                        aria-current={n === page ? "page" : undefined}
                        className={`flex h-9 min-w-9 items-center justify-center rounded-lg border px-2 text-sm transition-colors ${
                          n === page
                            ? "border-neon bg-neon font-semibold text-[#1a1206]"
                            : "border-line text-neutral-300 hover:border-neon"
                        }`}
                      >
                        {n}
                      </Link>
                    )}
                  </li>
                ))}
                <li>
                  {page < pages ? (
                    <Link
                      href={href({ page: page + 1 })}
                      aria-label="Próxima"
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-line transition-colors hover:border-neon"
                    >
                      <ChevronRight size={16} />
                    </Link>
                  ) : (
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-line text-neutral-700">
                      <ChevronRight size={16} />
                    </span>
                  )}
                </li>
              </ul>
            </nav>
          )}
        </section>
      </div>
    </div>
  );
}
