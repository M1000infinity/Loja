"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { gsap, useGSAP, prefersReducedMotion } from "@/lib/motion";

type Props = {
  open: boolean;
  onClose: () => void;
  side?: "left" | "right";
  title: string;
  children: ReactNode;
  footer?: ReactNode;
};

/**
 * Drawer com timeline GSAP reversível: overlay + painel (expo.out) e
 * itens com stagger a cada abertura. Fecha com ESC / clique fora.
 */
export default function Drawer({
  open,
  onClose,
  side = "right",
  title,
  children,
  footer,
}: Props) {
  const root = useRef<HTMLDivElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const tl = useRef<gsap.core.Timeline | null>(null);
  const mounted = useRef(false);

  useGSAP(
    () => {
      const dir = side === "right" ? 100 : -100;
      const t = gsap.timeline({
        paused: true,
        onReverseComplete: () => {
          gsap.set(root.current, { visibility: "hidden" });
        },
      });
      t.fromTo(
        overlay.current,
        { opacity: 0 },
        { opacity: 1, duration: 0.45, ease: "power2.out" },
        0,
      ).fromTo(
        panel.current,
        { xPercent: dir },
        { xPercent: 0, duration: 0.85, ease: "expo.out" },
        0,
      );
      if (prefersReducedMotion()) t.timeScale(60);
      tl.current = t;
    },
    { scope: root, dependencies: [side] },
  );

  useEffect(() => {
    const t = tl.current;
    if (!t) return;
    if (!mounted.current) {
      mounted.current = true;
      if (!open) return;
    }
    if (open) {
      gsap.set(root.current, { visibility: "visible" });
      t.timeScale(prefersReducedMotion() ? 60 : 1).play();
      document.body.style.overflow = "hidden";
      if (!prefersReducedMotion()) {
        gsap.fromTo(
          root.current?.querySelectorAll("[data-drawer-item]") ?? [],
          { opacity: 0, x: side === "right" ? 40 : -40 },
          {
            opacity: 1,
            x: 0,
            duration: 0.8,
            ease: "expo.out",
            stagger: 0.06,
            delay: 0.2,
            clearProps: "transform,opacity",
          },
        );
      }
    } else {
      t.timeScale(prefersReducedMotion() ? 60 : 1.6).reverse();
      document.body.style.overflow = "";
    }
    return () => {
      if (!open) document.body.style.overflow = "";
    };
  }, [open, side]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <div
      ref={root}
      className="invisible fixed inset-0 z-50"
      aria-hidden={!open}
    >
      <div
        ref={overlay}
        onClick={onClose}
        className="absolute inset-0 bg-black/70 backdrop-blur-[2px]"
      />
      <aside
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`absolute top-0 flex h-full w-full max-w-md flex-col border-line bg-surface ${
          side === "right" ? "right-0 border-l" : "left-0 border-r"
        }`}
      >
        <div className="flex items-center justify-between border-b border-line p-4">
          <h2 className="font-display text-lg font-semibold">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Fechar"
            className="cursor-pointer rounded-full p-1.5 text-neutral-400 transition-colors hover:bg-white/5 hover:text-white"
          >
            <X size={20} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain p-4">
          {children}
        </div>
        {footer && <div className="border-t border-line p-4">{footer}</div>}
      </aside>
    </div>
  );
}
