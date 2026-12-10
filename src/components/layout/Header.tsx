import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { categories } from "@/db/schema";
import { getSettings } from "@/lib/config";
import HeaderClient from "./HeaderClient";

export default async function Header() {
  if (!process.env.DATABASE_URL && process.env.NODE_ENV !== "production") {
    return <HeaderClient storeName={getSettings().storeName} categories={[]} />;
  }
  const cats = await db
    .select({ id: categories.id, name: categories.name, slug: categories.slug })
    .from(categories)
    .where(eq(categories.isActive, true))
    .orderBy(asc(categories.displayOrder));
  const { storeName } = getSettings();
  return <HeaderClient storeName={storeName} categories={cats} />;
}
