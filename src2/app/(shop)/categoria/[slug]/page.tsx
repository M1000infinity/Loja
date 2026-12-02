import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { categories } from "@/db/schema";
import { parseCatalogQuery } from "@/lib/catalog";
import Catalog from "@/components/catalog/Catalog";

type Params = Promise<{ slug: string }>;

async function getCategory(slug: string) {
  const [cat] = await db
    .select()
    .from(categories)
    .where(and(eq(categories.slug, slug), eq(categories.isActive, true)))
    .limit(1);
  return cat;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const cat = await getCategory((await params).slug);
  return { title: cat?.name ?? "Categoria" };
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const cat = await getCategory(slug);
  if (!cat) notFound();
  const query = parseCatalogQuery(await searchParams);

  return (
    <Catalog
      basePath={`/categoria/${cat.slug}`}
      title={cat.name}
      breadcrumb={[
        { label: "Início", href: "/" },
        { label: "Categorias", href: "/categorias" },
        { label: cat.name },
      ]}
      query={query}
      categoryId={cat.id}
      activeCategorySlug={cat.slug}
    />
  );
}
