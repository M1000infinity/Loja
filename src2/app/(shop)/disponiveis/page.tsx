import type { Metadata } from "next";
import { parseCatalogQuery } from "@/lib/catalog";
import Catalog from "@/components/catalog/Catalog";

export const metadata: Metadata = { title: "Disponíveis" };

export default async function AvailablePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = { ...parseCatalogQuery(await searchParams), status: "available" as const };
  return (
    <Catalog
      basePath="/disponiveis"
      title="Disponíveis"
      description="Produtos prontos para reservar."
      breadcrumb={[{ label: "Início", href: "/" }, { label: "Disponíveis" }]}
      query={query}
      fixedStatus="available"
    />
  );
}
