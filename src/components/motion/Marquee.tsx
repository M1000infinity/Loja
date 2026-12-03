"use client";

import { useRef } from "react";
import { gsap, useGSAP, MQ } from "@/lib/motion";

function Row({ items, hidden }: { items: string[]; hidden?: boolean }) {
  return (
    <div className="flex shrink-0 items-center" aria-hidden={hidden}>
      {items.map((t, i) => (
        <span
          key={i}
          className="flex items-center gap-8 whitespace-nowrap pr-8 font-display text-sm font-semibold uppercase tracking-[0.2em] text-neutral-400"
        >
          {t}
          <span className="h-1.5 w-1.5 rounded-full bg-neon" />
        </span>
      ))}
    </div>
  );
}

/** Faixa infinita. Desacelera ao passar o mouse. */
export default function Marquee({ items }: { items: string[] }) {
  const root = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MQ.motion, () => {
        if (!track.current) return;
        const tween = gsap.to(track.current, {
          xPercent: -50,
          duration: 38,
          ease: "none",
          repeat: -1,
        });
        const el = root.current;
        const slow = () => gsap.to(tween, { timeScale: 0.15, duration: 0.8, overwrite: true });
        const normal = () => gsap.to(tween, { timeScale: 1, duration: 0.8, overwrite: true });
        el?.addEventListener("mouseenter", slow);
        el?.addEventListener("mouseleave", normal);
        return () => {
          el?.removeEventListener("mouseenter", slow);
          el?.removeEventListener("mouseleave", normal);
        };
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  const half = Array.from({ length: 4 }, () => items).flat();

  return (
    <div
      ref={root}
      className="overflow-hidden border-y border-line bg-surface/60 py-4"
    >
      <div ref={track} className="flex w-max">
        <Row items={half} />
        <Row items={half} hidden />
      </div>
    </div>
  );
}
