"use client";

import { useEffect } from "react";
import { gsap, ScrollTrigger, prefersReducedMotion } from "@/lib/motion";

/**
 * Motor de animação global. Funciona por atributos, então qualquer
 * componente (inclusive Server Components) anima sem virar "use client":
 *
 *  data-reveal="up|fade|left|right|scale"  revela no scroll (em lote, com stagger)
 *  data-delay="0.3"                        atraso extra em segundos
 *  data-split                              revelação por palavras (AnimatedText)
 *  data-parallax="0.12"                    parallax com scrub
 *
 * Um MutationObserver detecta elementos novos (navegação, filtros, paginação),
 * então não depende de pathname/searchParams.
 */

type Offset = { x: number; y: number; scale: number };
const OFFSETS: Record<string, Offset> = {
  up: { x: 0, y: 40, scale: 1 },
  fade: { x: 0, y: 0, scale: 1 },
  left: { x: -48, y: 0, scale: 1 },
  right: { x: 48, y: 0, scale: 1 },
  scale: { x: 0, y: 16, scale: 0.94 },
};
const offsetOf = (el: Element): Offset =>
  OFFSETS[(el as HTMLElement).dataset.reveal || "up"] ?? OFFSETS.up;
const delayOf = (el: Element) =>
  parseFloat((el as HTMLElement).dataset.delay || "0") || 0;

export default function MotionProvider() {
  useEffect(() => {
    if (prefersReducedMotion()) return;

    const ctx = gsap.context(() => {});
    const seen = new WeakSet<Element>();
    const timers: number[] = [];
    let raf = 0;

    const reveal = (els: Element[]) => {
      const targets = els.filter(
        (el) =>
          !el.hasAttribute("data-revealed") &&
          !el.hasAttribute("data-revealing"),
      );
      if (!targets.length) return;
      targets.forEach((el) => el.setAttribute("data-revealing", ""));
      gsap.fromTo(
        targets,
        {
          opacity: 0,
          x: (_i: number, el: Element) => offsetOf(el).x,
          y: (_i: number, el: Element) => offsetOf(el).y,
          scale: (_i: number, el: Element) => offsetOf(el).scale,
        },
        {
          opacity: 1,
          x: 0,
          y: 0,
          scale: 1,
          duration: 1.1,
          ease: "expo.out",
          stagger: 0.08,
          delay: (_i: number, el: Element) => delayOf(el),
          overwrite: "auto",
          onComplete: () => {
            targets.forEach((el) => {
              el.setAttribute("data-revealed", "");
              el.removeAttribute("data-revealing");
              gsap.set(el, { clearProps: "opacity,transform" });
            });
          },
        },
      );
    };

    const fresh = (selector: string) =>
      Array.from(document.querySelectorAll<HTMLElement>(selector)).filter(
        (el) => {
          if (seen.has(el)) return false;
          seen.add(el);
          return true;
        },
      );

    const scan = () => {
      raf = 0;
      ctx.add(() => {
        // Remove triggers de elementos que saíram do DOM (troca de rota).
        ScrollTrigger.getAll().forEach((t) => {
          const el = t.trigger as Element | undefined;
          if (el && !el.isConnected) t.kill();
        });

        const reveals = fresh("[data-reveal]");
        if (reveals.length) {
          ScrollTrigger.batch(reveals, {
            start: "top 94%",
            once: true,
            interval: 0.1,
            batchMax: 8,
            onEnter: (batch) => reveal(batch),
          });
          // Rede de segurança: nada fica invisível se o trigger não disparar.
          timers.push(
            window.setTimeout(
              () =>
                reveal(
                  reveals.filter(
                    (el) => el.getBoundingClientRect().top < window.innerHeight,
                  ),
                ),
              1800,
            ),
          );
        }

        fresh("[data-split]").forEach((host) => {
          const inners = host.querySelectorAll(".split-inner");
          const delay = delayOf(host);
          const play = () => {
            if (host.hasAttribute("data-revealed")) return;
            gsap.fromTo(
              inners,
              { yPercent: 110 },
              {
                yPercent: 0,
                duration: 1.2,
                ease: "expo.out",
                stagger: 0.07,
                delay,
                onComplete: () => {
                  host.setAttribute("data-revealed", "");
                  gsap.set(inners, { clearProps: "transform" });
                },
              },
            );
          };
          ScrollTrigger.create({
            trigger: host,
            start: "top 94%",
            once: true,
            onEnter: play,
          });
          timers.push(
            window.setTimeout(() => {
              if (host.getBoundingClientRect().top < window.innerHeight) play();
            }, 1800),
          );
        });

        fresh("[data-parallax]").forEach((el) => {
          const amount = parseFloat(el.dataset.parallax || "0.1") || 0.1;
          gsap.fromTo(
            el,
            { yPercent: -amount * 100 },
            {
              yPercent: amount * 100,
              ease: "none",
              scrollTrigger: {
                trigger: el.parentElement ?? el,
                start: "top bottom",
                end: "bottom top",
                scrub: true,
              },
            },
          );
        });
      });
    };

    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(scan);
    };

    scan();
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      cancelAnimationFrame(raf);
      timers.forEach((t) => window.clearTimeout(t));
      ctx.revert();
      document
        .querySelectorAll("[data-revealing]")
        .forEach((el) => el.removeAttribute("data-revealing"));
    };
  }, []);

  return null;
}
