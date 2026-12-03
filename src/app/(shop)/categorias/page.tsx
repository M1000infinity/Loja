import type { Metadata } from "next";
import { and, asc, count, eq } from "drizzle-orm";
import { db } from "@/db";
import { categories, products } from "@/db/schema";
import Breadcrumb from "@/components/ui/Breadcrumb";
import CategoryCard from "@/components/ui/CategoryCard";
import AnimatedText from "@/components/motion/AnimatedText";

export const metadata: Metadata = { title: "Categorias" };

export default async function CategoriesPage() {
  const list = await db
    .select({
      id: categories.id,
      name: categories.name,
      slug: categories.slug,
      imageUrl: categories.imageUrl,
      total: count(products.id),
    })
    .from(categories)
    .leftJoin(
      products,
      and(eq(products.categoryId, categories.id), eq(products.isActive, true)),
    )
    .where(eq(categories.isActive, true))
    .groupBy(categories.id)
    .orderBy(asc(categories.displayOrder));

  return (
    <>
      <Breadcrumb items={[{ label: "Início", href: "/" }, { label: "Categorias" }]} />
      <div className="pt-4">
        <AnimatedText as="h1" text="Categorias" className="text-3xl font-bold sm:text-4xl" />
      </div>
      <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        {list.map((c, i) => (
          <CategoryCard
            key={c.id}
            name={c.name}
            slug={c.slug}
            imageUrl={c.imageUrl}
            total={c.total}
            index={i}
          />
        ))}
      </div>
      {list.length === 0 && (
        <p className="mt-8 text-sm text-neutral-500">Nenhuma categoria.</p>
      )}
    </>
  );
}
