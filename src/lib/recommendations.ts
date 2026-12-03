import { and, desc, eq, inArray, ne, notInArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { products } from "@/db/schema";

export type Recommendation = {
  id: string;
  slug: string;
  name: string;
  priceCents: number;
  compareAtPriceCents: number | null;
  imageUrl: string | null;
  stockStatus: string | null;
  stockQuantity: number;
  variant: string | null;
  categoryId: string | null;
};

function available() {
  return and(
    eq(products.isActive, true),
    ne(products.stockStatus, "sold_out"),
    sql`${products.stockQuantity} > 0`,
  );
}

function publicFields() {
  return {
    id: products.id,
    slug: products.slug,
    name: products.name,
    priceCents: products.priceCents,
    compareAtPriceCents: products.compareAtPriceCents,
    imageUrl: products.imageUrl,
    stockStatus: products.stockStatus,
    stockQuantity: products.stockQuantity,
    variant: products.variant,
    categoryId: products.categoryId,
  };
}

/** Recomendações para um produto: outras categorias primeiro, depois a mesma. */
export async function recommendationsForProduct(
  productId: string,
  categoryId: string | null,
  limit = 4,
): Promise<Recommendation[]> {
  const other = await db
    .select(publicFields())
    .from(products)
    .where(
      and(
        available(),
        ne(products.id, productId),
        categoryId
          ? sql`${products.categoryId} is distinct from ${categoryId}`
          : undefined,
      ),
    )
    .orderBy(desc(products.createdAt))
    .limit(limit);

  if (other.length >= limit || !categoryId) return other;

  const same = await db
    .select(publicFields())
    .from(products)
    .where(
      and(
        available(),
        ne(products.id, productId),
        eq(products.categoryId, categoryId),
      ),
    )
    .orderBy(desc(products.createdAt))
    .limit(limit - other.length);

  return [...other, ...same];
}

/** Recomendações para o carrinho, excluindo os itens já adicionados. */
export async function recommendationsForCart(
  productIds: string[],
  limit = 4,
): Promise<Recommendation[]> {
  const ids = [...new Set(productIds)].slice(0, 50);
  if (ids.length === 0) return [];

  const cartProducts = await db
    .select({ categoryId: products.categoryId })
    .from(products)
    .where(inArray(products.id, ids));
  const categoryIds = [
    ...new Set(cartProducts.map((p) => p.categoryId).filter((id): id is string => !!id)),
  ];

  // Primeiro tenta complementos de outras categorias (cross-sell).
  const others = categoryIds.length
    ? await db
        .select(publicFields())
        .from(products)
        .where(
          and(
            available(),
            notInArray(products.id, ids),
            sql`${products.categoryId} not in (${sql.join(
              categoryIds.map((id) => sql`${id}`),
              sql`, `,
            )})`,
          ),
        )
        .orderBy(desc(products.createdAt))
        .limit(limit)
    : [];

  if (others.length >= limit) return others;

  // Completa com itens da mesma categoria que não estejam no carrinho.
  const same = categoryIds.length
    ? await db
        .select(publicFields())
        .from(products)
        .where(
          and(
            available(),
            notInArray(products.id, ids),
            inArray(products.categoryId, categoryIds),
          ),
        )
        .orderBy(desc(products.createdAt))
        .limit(limit - others.length)
    : [];

  return [...others, ...same];
}

export function toRecommendation(p: Recommendation) {
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    priceCents: p.priceCents,
    compareAtPriceCents: p.compareAtPriceCents,
    imageUrl: p.imageUrl,
    stockStatus: p.stockStatus,
    stockQuantity: p.stockQuantity,
    variant: p.variant,
  };
}
