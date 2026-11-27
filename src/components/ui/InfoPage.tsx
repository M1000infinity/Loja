import type { ReactNode } from "react";
import Breadcrumb from "@/components/ui/Breadcrumb";
import AnimatedText from "@/components/motion/AnimatedText";

/** Casca das páginas institucionais. */
export default function InfoPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-3xl pb-4">
      <Breadcrumb items={[{ label: "Início", href: "/" }, { label: title }]} />
      <div className="pt-4">
        <AnimatedText as="h1" text={title} className="text-3xl font-bold sm:text-4xl" />
        {intro && (
          <p data-reveal="fade" data-delay="0.2" className="mt-3 text-neutral-400">
            {intro}
          </p>
        )}
      </div>
      <div className="mt-10 space-y-4">{children}</div>
    </div>
  );
}

export function InfoCard({
  title,
  children,
  index,
}: {
  title: string;
  children: ReactNode;
  index?: string;
}) {
  return (
    <section data-reveal="" className="rounded-2xl border border-line bg-surface p-6">
      <div className="flex items-start gap-4">
        {index && (
          <span className="font-display text-3xl font-bold text-neon/80">{index}</span>
        )}
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg font-semibold">{title}</h2>
          <div className="mt-2 space-y-2 text-sm leading-relaxed text-neutral-400">
            {children}
          </div>
        </div>
      </div>
    </section>
  );
}
