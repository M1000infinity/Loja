"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Plus } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { formatBRL } from "@/lib/format";
import ProductImage from "@/components/ProductImage";
import { track } from "@/components/analytics/track";
import PriceTag from "@/components/pricing/PriceTag";
type Recommendation = {
  id: string;
  slug: string;
  name: string;
  priceCents: number;
  compareAtPriceCents?: number | null;
  imageUrl: string | null;
  stockStatus: string | null;
  stockQuantity: number;
  variant: string | null;
};

export default function CompleteOrder({ productIds }: { productIds: string[] }) {
  const { addItem } = useCart();
  const [items, setItems] = useState<Recommendation[]>([]);
  const key = productIds.join(",");

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    fetch(`/api/recomendacoes?ids=${encodeURIComponent(key)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((data) => {
        if (!cancelled) setItems(Array.isArray(data.items) ? data.items : []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [key]);

  if (items.length === 0) return null;

  return (
    <section className="rounded-2xl border border-line bg-surface p-5">
      <h2 className="font-display text-lg font-semibold">Complete seu pedido</h2>
      <p className="mt-1 text-xs text-neutral-500">
        Sugestões para acompanhar o que você escolheu.
      </p>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {items.map((p) => (
          <li key={p.id} className="flex items-center gap-3 rounded-xl border border-line bg-background p-3">
            <Link href={`/produto/${p.slug}`} className="h-16 w-16 shrink-0 overflow-hidden rounded-lg">
              <ProductImage src={p.imageUrl} alt={p.name} iconSize={20} />
            </Link>
            <div className="min-w-0 flex-1">
              <Link href={`/produto/${p.slug}`} className="line-clamp-2 text-sm font-medium hover:text-neon">
                {p.name}
              </Link>
              <PriceTag
                priceCents={p.priceCents}
                compareAtCents={p.compareAtPriceCents}
                size="sm"
              />
            </div>
            {p.variant?.trim() ? (
              <Link
                href={`/produto/${p.slug}`}
                aria-label={`Escolher opção de ${p.name}`}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line text-neutral-300 transition-colors hover:border-neon hover:text-neon"
              >
                <ArrowRight size={17} />
              </Link>
            ) : (
              <button
                type="button"
                aria-label={`Adicionar ${p.name}`}
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-neon text-[#1a1206] transition-transform hover:scale-105"
                onClick={() => {
                  track("add_to_cart", p.id);
                  addItem(
                    {
                      productId: p.id,
                      slug: p.slug,
                      name: p.name,
                      imageUrl: p.imageUrl,
                      unitPriceCents: p.priceCents,
                      stockQuantity: p.stockQuantity,
                    },
                    1,
                  );
                }}
              >
                <Plus size={17} />
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
