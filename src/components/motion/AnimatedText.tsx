import { Fragment, type ElementType } from "react";

type Props = {
  text: string;
  as?: ElementType;
  className?: string;
  /** palavras destacadas em neon */
  accent?: string[];
  delay?: number;
};

/**
 * Título com revelação "máscara" por palavra. Renderizado no servidor
 * (sem layout shift); a animação é feita pelo MotionProvider via data-split.
 */
export default function AnimatedText({
  text,
  as: Tag = "h2",
  className,
  accent = [],
  delay,
}: Props) {
  const words = text.split(" ");
  return (
    <Tag
      className={className}
      aria-label={text}
      data-split=""
      data-delay={delay}
    >
      {words.map((w, i) => (
        <Fragment key={i}>
          <span className="split-word" aria-hidden="true">
            <span
              className={`split-inner ${accent.includes(w) ? "text-neon" : ""}`}
            >
              {w}
            </span>
          </span>
          {i < words.length - 1 ? " " : null}
        </Fragment>
      ))}
    </Tag>
  );
}
