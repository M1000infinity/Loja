import Link from "next/link";
import { formatBRL, formatDate, parseVariants } from "@/lib/format";
import { canPurchase, stockBadge, stockLabel } from "@/lib/stock";
import ProductImage from "@/components/ProductImage";
import CardAction from "@/components/CardAction";
import Stars from "@/components/reviews/Stars";
import PriceTag from "@/components/pricing/PriceTag";
import DiscountBadge from "@/components/pricing/DiscountBadge";

const BADGE: Record<string, string> = {
  available: "bg-neon text-[#1a1206]",
  preorder: "bg-[#f0c778] text-[#1a1206]",
  sold_out: "bg-neutral-800 text-neutral-300",
};

export type ProductCardData = {
  id: string;
  slug: string;
  name: string;
  priceCents: number;
  compareAtPriceCents?: number | null;
  imageUrl: string | null;
  stockStatus: string | null;
  stockQuantity?: number | null;
  variant: string | null;
  description?: string | null;
  expectedDate?: string | null;
  ratingAverage?: number | null;
  ratingCount?: number | null;
};

export default function ProductCard({
  product,
  layout = "grid",
}: {
  product: ProductCardData;
  layout?: "grid" | "list";
}) {
  const status = stockBadge(product);
  const href = `/produto/${product.slug}`;
  const list = layout === "list";

  const image = (
    <Link
      href={href}
      tabIndex={-1}
      aria-hidden="true"
      className={`relative block shrink-0 overflow-hidden bg-background ${
        list ? "aspect-square w-32 sm:w-48" : "aspect-square"
      }`}
    >
      <ProductImage
        src={product.imageUrl}
        alt={product.name}
        className="transition-transform duration-[900ms] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-110"
      />
      <span
        className={`absolute left-2.5 top-2.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${BADGE[status]}`}
      >
        {stockLabel(product)}
      </span>
      <DiscountBadge
        priceCents={product.priceCents}
        compareAtCents={product.compareAtPriceCents}
      />
    </Link>
  );

  return (
    <article
      data-reveal=""
      className={`group relative overflow-hidden rounded-[1.35rem] border border-line bg-surface transition-[border-color,box-shadow,transform] duration-500 hover:-translate-y-1 hover:border-neon/60 hover:shadow-[0_24px_55px_-28px_rgba(216,162,74,0.45)] ${
        list ? "flex" : "flex flex-col"
      }`}
    >
      {image}
      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 text-sm font-semibold leading-snug">
          <Link href={href} className="transition-colors hover:text-neon">
            {product.name}
          </Link>
        </h3>
        {(product.ratingCount ?? 0) > 0 && (
          <div className="mt-1.5 flex items-center gap-1.5">
            <Stars value={(product.ratingAverage ?? 0) / 100} size={12} />
            <span className="text-[11px] text-neutral-500">
              ({product.ratingCount})
            </span>
          </div>
        )}
        {list && product.description && (
          <p className="mt-1 line-clamp-2 text-xs text-neutral-500">
            {product.description}
          </p>
        )}
        <div className="mt-auto pt-3">
          <PriceTag
            priceCents={product.priceCents}
            compareAtCents={product.compareAtPriceCents}
            size="sm"
          />
          <p className="mt-1 text-[11px] text-neutral-500">
            {!canPurchase(product)
              ? "Produto esgotado"
              : status === "preorder" && product.expectedDate
                ? `Previsto para ${formatDate(product.expectedDate)}`
                : "no Pix ou dinheiro · frete grátis"}
          </p>
          <div className={list ? "max-w-48" : ""}>
            <CardAction
              product={{
                id: product.id,
                slug: product.slug,
                name: product.name,
                imageUrl: product.imageUrl,
                priceCents: product.priceCents,
                compareAtPriceCents: product.compareAtPriceCents ?? null,
                stockStatus: product.stockStatus,
                stockQuantity: product.stockQuantity ?? 0,
                hasVariants: parseVariants(product.variant).length > 0,
              }}
            />
          </div>
        </div>
      </div>
    </article>
  );
}
