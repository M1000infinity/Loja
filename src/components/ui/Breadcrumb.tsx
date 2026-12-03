import Link from "next/link";
import { ChevronRight } from "lucide-react";

export default function Breadcrumb({
  items,
}: {
  items: { label: string; href?: string }[];
}) {
  return (
    <nav aria-label="Breadcrumb" data-reveal="fade" className="pt-6">
      <ol className="flex flex-wrap items-center gap-1.5 text-xs text-neutral-500">
        {items.map((it, i) => (
          <li key={i} className="flex items-center gap-1.5">
            {it.href ? (
              <Link href={it.href} className="transition-colors hover:text-neon">
                {it.label}
              </Link>
            ) : (
              <span className="text-neutral-300" aria-current="page">
                {it.label}
              </span>
            )}
            {i < items.length - 1 && <ChevronRight size={12} />}
          </li>
        ))}
      </ol>
    </nav>
  );
}
