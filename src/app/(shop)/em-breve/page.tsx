import type { Metadata } from "next";
import { parseCatalogQuery } from "@/lib/catalog";
import Catalog from "@/components/catalog/Catalog";

export const metadata: Metadata = { title: "Em breve" };

export default async function UpcomingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = { ...parseCatalogQuery(await searchParams), status: "preorder" as const };
  return (
    <Catalog
      basePath="/em-breve"
      title="Em breve"
      description="Reserve com antecedência os produtos que estão chegando."
      breadcrumb={[{ label: "Início", href: "/" }, { label: "Em breve" }]}
      query={query}
      fixedStatus="preorder"
    />
  );
}
