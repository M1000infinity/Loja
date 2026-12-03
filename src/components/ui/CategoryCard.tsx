import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export default function CategoryCard({
  name,
  slug,
  imageUrl,
  total,
  index,
}: {
  name: string;
  slug: string;
  imageUrl: string | null;
  total?: number;
  index: number;
}) {
  return (
    <Link
      href={`/categoria/${slug}`}
      data-reveal=""
      className="group relative flex aspect-[4/3] flex-col justify-between overflow-hidden rounded-[1.35rem] border border-line bg-gradient-to-br from-surface-2 to-background p-5 transition-[border-color,box-shadow] duration-500 hover:border-neon/60 hover:shadow-[0_24px_55px_-28px_rgba(216,162,74,0.45)]"
    >
      {imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-50 transition-transform duration-[900ms] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-110"
        />
      )}
      <span className="pointer-events-none absolute -right-4 -top-6 select-none font-display text-[7rem] font-bold leading-none text-white/[0.04] transition-colors duration-500 group-hover:text-neon/10">
        {String(index + 1).padStart(2, "0")}
      </span>
      <span className="relative flex h-9 w-9 items-center justify-center rounded-full border border-line bg-background/60 text-neutral-400 transition-all duration-500 group-hover:rotate-45 group-hover:border-neon group-hover:bg-neon group-hover:text-[#1a1206]">
        <ArrowUpRight size={16} />
      </span>
      <div className="relative">
        <h3 className="font-display text-lg font-semibold">{name}</h3>
        {total !== undefined && (
          <p className="text-xs text-neutral-500">
            {total} {total === 1 ? "produto" : "produtos"}
          </p>
        )}
      </div>
    </Link>
  );
}
