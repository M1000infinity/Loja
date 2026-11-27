import type { Metadata } from "next";
import { parseCatalogQuery } from "@/lib/catalog";
import Catalog from "@/components/catalog/Catalog";

export const metadata: Metadata = { title: "Produtos" };

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = parseCatalogQuery(await searchParams);
  return (
    <Catalog
      basePath="/produtos"
      title={query.q ? "Resultados da busca" : "Todos os produtos"}
      breadcrumb={[{ label: "Início", href: "/" }, { label: "Produtos" }]}
      query={query}
    />
  );
}
