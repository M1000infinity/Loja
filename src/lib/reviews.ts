import { and, eq, isNotNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { productComments, products } from "@/db/schema";

/** Recalcula média (em centésimos) e total de notas aprovadas do produto. */
export async function refreshProductRating(productId: string) {
  const [row] = await db
    .select({
      total: sql<number>`count(*)::int`,
      avg: sql<number>`coalesce(avg(${productComments.rating}), 0)`,
    })
    .from(productComments)
    .where(
      and(
        eq(productComments.productId, productId),
        eq(productComments.isApproved, true),
        isNotNull(productComments.rating),
      ),
    );

  const count = Number(row?.total ?? 0);
  const average = count > 0 ? Math.round(Number(row?.avg ?? 0) * 100) : 0;
  await db
    .update(products)
    .set({ ratingAverage: average, ratingCount: count })
    .where(eq(products.id, productId));
}

export function ratingLabel(averageCents: number) {
  return (averageCents / 100).toFixed(1).replace(".", ",");
}
