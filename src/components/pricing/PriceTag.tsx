import { formatBRL } from "@/lib/format";
import { discountInfo } from "@/lib/pricing";

type Props = {
  priceCents: number;
  compareAtCents?: number | null;
  size?: "sm" | "md" | "lg";
  showSavings?: boolean;
  className?: string;
};

/** Exibe "De/Por" com preço anterior riscado, selo de % e economia. */
export default function PriceTag({
  priceCents,
  compareAtCents,
  size = "md",
  showSavings = false,
  className = "",
}: Props) {
  const info = discountInfo(priceCents, compareAtCents);
  const priceClass =
    size === "lg" ? "text-4xl" : size === "sm" ? "text-lg" : "text-xl";

  if (!info) {
    return (
      <p className={`font-display font-bold text-neon ${priceClass} ${className}`}>
        {formatBRL(priceCents)}
      </p>
    );
  }

  return (
    <div className={className}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-neutral-500 line-through sm:text-sm">
          {formatBRL(info.compareAtCents)}
        </span>
        <span className="rounded-full bg-emerald-400/15 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
          {info.percent}% OFF
        </span>
      </div>
      <p className={`font-display font-bold text-neon ${priceClass}`}>
        {formatBRL(priceCents)}
      </p>
      {showSavings && (
        <p className="mt-0.5 text-xs font-medium text-emerald-300">
          Você economiza {formatBRL(info.savingsCents)}
        </p>
      )}
    </div>
  );
}
