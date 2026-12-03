import Link from "next/link";
import { formatBRL, formatDate, parseVariants } from "@/lib/format";
import { canPurchase, stockBadge, stockLabel } from "@/lib/stock";
import ProductImage from "@/components/ProductImage";
import CardAction from "@/components/CardAction";

const BADGE: Record<string, string> = {
  available: "bg-neon text-black",
  preorder: "bg-amber-400 text-black",
  sold_out: "bg-neutral-700 text-neutral-200",
};

export type ProductCardData = {
  id: string;
  slug: string;
  name: string;
  priceCents: number;
  imageUrl: string | null;
  stockStatus: string | null;
  stockQuantity?: number | null;
  variant: string | null;
  description?: string | null;
  expectedDate?: string | null;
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
    </Link>
  );

  return (
    <article
      data-reveal=""
      className={`group relative overflow-hidden rounded-2xl border border-line bg-surface transition-[border-color,box-shadow] duration-500 hover:border-neon/50 hover:shadow-[0_20px_50px_-25px_rgba(57,255,20,0.35)] ${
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
        {list && product.description && (
          <p className="mt-1 line-clamp-2 text-xs text-neutral-500">
            {product.description}
          </p>
        )}
        <div className="mt-auto pt-3">
          <p className="text-lg font-bold text-neon">
            {formatBRL(product.priceCents)}
          </p>
          <p className="text-[11px] text-neutral-500">
            {!canPurchase(product)
              ? "Produto esgotado"
              : status === "preorder" && product.expectedDate
                ? `Previsto para ${formatDate(product.expectedDate)}`
                : "à vista no Pix ou dinheiro"}
          </p>
          <div className={list ? "max-w-48" : ""}>
            <CardAction
              product={{
                id: product.id,
                slug: product.slug,
                name: product.name,
                imageUrl: product.imageUrl,
                priceCents: product.priceCents,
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
