import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  ilike,
  gt,
  lte,
  or,
  type SQL,
} from "drizzle-orm";
import { db } from "@/db";
import { products } from "@/db/schema";

export const SORTS = [
  { key: "recent", label: "Mais recentes" },
  { key: "name_asc", label: "Nome (A–Z)" },
  { key: "name_desc", label: "Nome (Z–A)" },
  { key: "price_asc", label: "Menor preço" },
  { key: "price_desc", label: "Maior preço" },
] as const;
export type SortKey = (typeof SORTS)[number]["key"];

export const LIMITS = [12, 24, 48] as const;
export type StockStatus = "available" | "preorder" | "sold_out";
const STATUSES: StockStatus[] = ["available", "preorder", "sold_out"];

export type CatalogQuery = {
  q?: string;
  status?: StockStatus;
  sort: SortKey;
  page: number;
  limit: number;
  view: "grid" | "list";
  /** em reais */
  min?: number;
  max?: number;
};

type SP = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) =>
  Array.isArray(v) ? v[0] : v;

function num(v: string | undefined) {
  if (!v) return undefined;
  const n = parseFloat(v.replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

export function parseCatalogQuery(sp: SP): CatalogQuery {
  const sort = first(sp.sort);
  const status = first(sp.status);
  const limit = parseInt(first(sp.limit) ?? "", 10);
  const page = parseInt(first(sp.page) ?? "", 10);
  return {
    q: first(sp.q)?.trim().slice(0, 80) || undefined,
    status: STATUSES.includes(status as StockStatus)
      ? (status as StockStatus)
      : undefined,
    sort: SORTS.some((s) => s.key === sort) ? (sort as SortKey) : "recent",
    page: Number.isFinite(page) && page > 0 ? page : 1,
    limit: (LIMITS as readonly number[]).includes(limit) ? limit : LIMITS[0],
    view: first(sp.view) === "list" ? "list" : "grid",
    min: num(first(sp.min)),
    max: num(first(sp.max)),
  };
}

export async function queryProducts(query: CatalogQuery, categoryId?: string) {
  const conds: (SQL | undefined)[] = [eq(products.isActive, true)];
  if (categoryId) conds.push(eq(products.categoryId, categoryId));
  if (query.status === "available") {
    conds.push(eq(products.stockStatus, "available"), gt(products.stockQuantity, 0));
  } else if (query.status === "preorder") {
    conds.push(eq(products.stockStatus, "preorder"), gt(products.stockQuantity, 0));
  } else if (query.status === "sold_out") {
    conds.push(
      or(eq(products.stockStatus, "sold_out"), lte(products.stockQuantity, 0)),
    );
  }
  if (query.q) {
    const like = `%${query.q.replace(/[%_\\]/g, "\\$&")}%`;
    conds.push(or(ilike(products.name, like), ilike(products.description, like)));
  }
  if (query.min !== undefined)
    conds.push(gte(products.priceCents, Math.round(query.min * 100)));
  if (query.max !== undefined)
    conds.push(lte(products.priceCents, Math.round(query.max * 100)));
  const where = and(...conds);

  const order = {
    recent: desc(products.createdAt),
    name_asc: asc(products.name),
    name_desc: desc(products.name),
    price_asc: asc(products.priceCents),
    price_desc: desc(products.priceCents),
  }[query.sort];

  const [{ total }] = await db
    .select({ total: count() })
    .from(products)
    .where(where);

  const pages = Math.max(1, Math.ceil(total / query.limit));
  const page = Math.min(query.page, pages);

  const items = await db
    .select()
    .from(products)
    .where(where)
    .orderBy(order, asc(products.id))
    .limit(query.limit)
    .offset((page - 1) * query.limit);

  return { items, total, pages, page };
}
