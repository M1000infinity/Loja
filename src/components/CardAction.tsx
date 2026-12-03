"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Check, ShoppingBag } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { flyToCart } from "@/lib/fly";
import { canPurchase, stockQuantity } from "@/lib/stock";
import { track } from "@/components/analytics/track";

type Props = {
  product: {
    id: string;
    slug: string;
    name: string;
    imageUrl: string | null;
    priceCents: number;
    compareAtPriceCents?: number | null;
    stockStatus: string | null;
    stockQuantity?: number | null;
    hasVariants: boolean;
  };
};

/** Ação rápida do card: adiciona direto ou leva ao produto quando precisa escolher. */
export default function CardAction({ product }: Props) {
  const { addItem, openCart } = useCart();
  const ref = useRef<HTMLButtonElement>(null);
  const [added, setAdded] = useState(false);
const status = product.stockStatus ?? "available";
  const href = `/produto/${product.slug}`;
  const available = canPurchase(product);

  if (!available)
    return (
      <Link href={href} className="btn btn-ghost mt-3 w-full !py-2 text-xs">
        Avise-me
      </Link>
    );
  if (product.hasVariants)
    return (
      <Link href={href} className="btn btn-ghost mt-3 w-full !py-2 text-xs">
        Escolher opção
      </Link>
    );

  return (
    <button
      ref={ref}
      className="btn mt-3 w-full !py-2 text-xs"
      onClick={() => {
        addItem({
          productId: product.id,
          slug: product.slug,
          name: product.name,
          imageUrl: product.imageUrl,
          unitPriceCents: product.priceCents,
          compareAtPriceCents: product.compareAtPriceCents ?? null,
          stockQuantity: stockQuantity(product),
        });
        track("add_to_cart", product.id);
        setAdded(true);
        setTimeout(() => setAdded(false), 1600);
        flyToCart(ref.current, openCart);
      }}
    >
      {added ? (
        <>
          <Check size={14} /> Adicionado
        </>
      ) : (
        <>
          <ShoppingBag size={14} />
          {status === "preorder" ? "Reservar" : "Adicionar"}
        </>
      )}
    </button>
  );
}
