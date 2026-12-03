import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { banners } from "@/db/schema";

export type BannerRow = typeof banners.$inferSelect;

/** Banners públicos: só ativos, na ordem definida pelo owner. */
export async function listActiveBanners(): Promise<BannerRow[]> {
  return db
    .select()
    .from(banners)
    .where(eq(banners.isActive, true))
    .orderBy(asc(banners.displayOrder), asc(banners.createdAt));
}

export async function listAllBanners(): Promise<BannerRow[]> {
  return db
    .select()
    .from(banners)
    .orderBy(asc(banners.displayOrder), asc(banners.createdAt));
}

export async function findBanner(id: string) {
  const [row] = await db.select().from(banners).where(eq(banners.id, id)).limit(1);
  return row ?? null;
}

/** Próxima posição livre para um banner novo. */
export async function nextBannerOrder() {
  const rows = await db.select({ order: banners.displayOrder }).from(banners);
  return rows.reduce((max, r) => Math.max(max, r.order ?? 0), 0) + 1;
}

export async function hasActiveBanner() {
  const [row] = await db
    .select({ id: banners.id })
    .from(banners)
    .where(and(eq(banners.isActive, true)))
    .limit(1);
  return !!row;
}
