import { discountInfo } from "@/lib/pricing";

/** Selo sobre a foto do produto: "−10%" quando há desconto real. */
export default function DiscountBadge({
  priceCents,
  compareAtCents,
}: {
  priceCents: number;
  compareAtCents?: number | null;
}) {
  const info = discountInfo(priceCents, compareAtCents);
  if (!info) return null;
  return (
    <span className="absolute bottom-2.5 left-2.5 rounded-full bg-emerald-400 px-2.5 py-0.5 text-[11px] font-bold text-[#062313] shadow-lg">
      −{info.percent}%
    </span>
  );
}
