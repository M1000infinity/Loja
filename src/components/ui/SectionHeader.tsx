import Link from "next/link";
import { ArrowRight } from "lucide-react";
import AnimatedText from "@/components/motion/AnimatedText";

export default function SectionHeader({
  title,
  href,
  linkLabel = "Ver todos",
  eyebrow,
}: {
  title: string;
  href?: string;
  linkLabel?: string;
  eyebrow?: string;
}) {
  return (
    <div className="mb-8 flex items-end justify-between gap-4">
      <div>
        {eyebrow && (
          <p
            data-reveal="fade"
            className="mb-2 text-xs font-semibold uppercase tracking-[0.25em] text-neon"
          >
            {eyebrow}
          </p>
        )}
        <AnimatedText as="h2" text={title} className="text-2xl font-bold sm:text-3xl" />
      </div>
      {href && (
        <Link
          href={href}
          data-reveal="fade"
          className="group inline-flex shrink-0 items-center gap-1.5 text-sm text-neutral-400 transition-colors hover:text-neon"
        >
          {linkLabel}
          <ArrowRight
            size={16}
            className="transition-transform duration-300 group-hover:translate-x-1"
          />
        </Link>
      )}
    </div>
  );
}
