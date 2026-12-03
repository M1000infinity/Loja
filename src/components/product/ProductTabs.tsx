"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { gsap, useGSAP, EASE, prefersReducedMotion } from "@/lib/motion";

type Tab = { id: string; label: string; content: ReactNode };

/** Abas com indicador deslizante e troca de painel com fade/slide. */
export default function ProductTabs({ tabs }: { tabs: Tab[] }) {
  const [active, setActive] = useState(tabs[0].id);
  const list = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const first = useRef(true);

  const place = (animate: boolean) => {
    const btn = list.current?.querySelector<HTMLElement>(`[data-tab="${active}"]`);
    if (!btn || !bar.current) return;
    const vars = { x: btn.offsetLeft, width: btn.offsetWidth };
    if (animate && !prefersReducedMotion())
      gsap.to(bar.current, { ...vars, duration: 0.7, ease: EASE.out });
    else gsap.set(bar.current, vars);
  };

  useGSAP(
    () => {
      place(!first.current);
      if (!first.current && panel.current && !prefersReducedMotion()) {
        gsap.fromTo(
          panel.current,
          { opacity: 0, y: 14 },
          { opacity: 1, y: 0, duration: 0.6, ease: EASE.smooth, clearProps: "transform" },
        );
      }
      first.current = false;
    },
    { dependencies: [active], scope: list },
  );

  useEffect(() => {
    const onResize = () => place(false);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  });

  const current = tabs.find((t) => t.id === active) ?? tabs[0];

  return (
    <div data-reveal="" className="rounded-3xl border border-line bg-surface">
      <div ref={list} role="tablist" className="relative flex gap-1 overflow-x-auto border-b border-line px-3">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            data-tab={t.id}
            aria-selected={active === t.id}
            onClick={() => setActive(t.id)}
            className={`cursor-pointer whitespace-nowrap px-4 py-4 text-sm font-medium transition-colors ${
              active === t.id ? "text-neon" : "text-neutral-400 hover:text-white"
            }`}
          >
            {t.label}
          </button>
        ))}
        <span ref={bar} aria-hidden="true" className="absolute bottom-0 left-0 h-0.5 w-0 bg-neon" />
      </div>
      <div ref={panel} role="tabpanel" className="p-6 text-sm leading-relaxed text-neutral-300">
        {current.content}
      </div>
    </div>
  );
}
