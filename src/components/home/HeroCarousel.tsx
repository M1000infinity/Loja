"use client";

import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

export type CarouselBanner = {
  id: string;
  title: string;
  subtitle: string | null;
  imageUrl: string;
  ctaLabel: string | null;
  ctaHref: string | null;
};

const INTERVAL_MS = 6000;

/**
 * Carrossel da página inicial.
 *
 * - Usa apenas URLs validadas no servidor (caminho interno ou https).
 * - A imagem é fundo com overlay escuro: o texto continua legível e não
 *   depende de alt decorativo.
 * - Honra `prefers-reduced-motion` (sem troca automática).
 * - Navegável por teclado e com "pausa" ao passar o mouse/focar.
 */
export default function HeroCarousel({ banners }: { banners: CarouselBanner[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const region = useRef<HTMLElement>(null);

  const count = banners.length;
  const go = useCallback(
    (delta: number) => setIndex((i) => (i + delta + count) % count),
    [count],
  );

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduceMotion(mq.matches);
    update();
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);

  useEffect(() => {
    if (count <= 1 || paused || reduceMotion) return;
    const id = window.setInterval(() => go(1), INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [count, paused, reduceMotion, go]);

  if (count === 0) return null;

  return (
    <section
      ref={region}
      aria-roledescription="carrossel"
      aria-label="Destaques da loja"
      className="relative mt-6 overflow-hidden rounded-3xl border border-line bg-surface"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(1);
        if (e.key === "ArrowLeft") go(-1);
      }}
      tabIndex={-1}
    >
      <div className="relative aspect-[16/10] w-full sm:aspect-[21/9]">
        {banners.map((b, i) => (
          <div
            key={b.id}
            aria-hidden={i !== index}
            className={`absolute inset-0 transition-opacity duration-700 ${
              i === index ? "opacity-100" : "pointer-events-none opacity-0"
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={b.imageUrl}
              alt=""
              className="h-full w-full object-cover"
              loading={i === 0 ? "eager" : "lazy"}
              decoding="async"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/15" />

            <div className="absolute inset-0 flex flex-col justify-end gap-3 p-6 pb-14 sm:justify-center sm:gap-4 sm:p-12">
              <h1 className="max-w-xl font-display text-3xl font-bold leading-tight text-white sm:text-5xl">
                {b.title}
              </h1>
              {b.subtitle && (
                <p className="max-w-lg text-sm text-neutral-200 sm:text-base">{b.subtitle}</p>
              )}
              {b.ctaLabel && b.ctaHref && (
                <div>
                  {b.ctaHref.startsWith("/") ? (
                    <Link href={b.ctaHref} className="btn inline-flex !px-6 !py-3">
                      {b.ctaLabel} <ArrowRight size={16} />
                    </Link>
                  ) : (
                    <a
                      href={b.ctaHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn inline-flex !px-6 !py-3"
                    >
                      {b.ctaLabel} <ArrowRight size={16} />
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {count > 1 && (
        <>
          <button
            type="button"
            onClick={() => go(-1)}
            aria-label="Banner anterior"
            className="absolute left-3 top-1/2 hidden -translate-y-1/2 cursor-pointer rounded-full border border-white/25 bg-black/45 p-2 text-white backdrop-blur transition hover:bg-black/70 sm:block"
          >
            <ChevronLeft size={20} />
          </button>
          <button
            type="button"
            onClick={() => go(1)}
            aria-label="Próximo banner"
            className="absolute right-3 top-1/2 hidden -translate-y-1/2 cursor-pointer rounded-full border border-white/25 bg-black/45 p-2 text-white backdrop-blur transition hover:bg-black/70 sm:block"
          >
            <ChevronRight size={20} />
          </button>

          <div className="absolute bottom-4 right-5 flex gap-2 sm:left-1/2 sm:right-auto sm:-translate-x-1/2">
            {banners.map((b, i) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Ir para o banner ${i + 1}`}
                aria-current={i === index}
                className={`h-2 cursor-pointer rounded-full transition-all ${
                  i === index ? "w-7 bg-neon" : "w-2 bg-white/50 hover:bg-white/80"
                }`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
