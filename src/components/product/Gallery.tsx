"use client";

import { useRef, useState } from "react";
import ProductImage from "@/components/ProductImage";
import { gsap } from "@/lib/motion";

/**
 * Galeria: entrada com máscara (CSS, sem flash), zoom que segue o cursor
 * (GSAP, só em ponteiro fino) e miniaturas com fade ao trocar.
 */
export default function Gallery({
  images,
  name,
}: {
  images: string[];
  name: string;
}) {
  const [active, setActive] = useState(0);
  const frame = useRef<HTMLDivElement>(null);
  const zoom = useRef<HTMLDivElement>(null);
  const hasImage = images.length > 0;

  const canZoom = () =>
    hasImage &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  return (
    <div className="space-y-4">
      <div className="animate-img-reveal">
        <div
          ref={frame}
          onMouseEnter={() => {
            if (canZoom())
              gsap.to(zoom.current, { scale: 1.9, duration: 0.7, ease: "power3.out" });
          }}
          onMouseMove={(e) => {
            const el = frame.current;
            if (!el || !zoom.current) return;
            const r = el.getBoundingClientRect();
            zoom.current.style.transformOrigin = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`;
          }}
          onMouseLeave={() =>
            gsap.to(zoom.current, { scale: 1, duration: 0.8, ease: "power3.out" })
          }
          className={`relative aspect-square overflow-hidden rounded-3xl border border-line bg-surface ${
            hasImage ? "cursor-zoom-in" : ""
          }`}
        >
          <div className="animate-img-zoom h-full w-full">
            <div ref={zoom} key={active} className="animate-fade-in h-full w-full will-change-transform">
              <ProductImage src={images[active]} alt={name} iconSize={96} />
            </div>
          </div>
        </div>
      </div>

      {images.length > 1 && (
        <ul className="grid grid-cols-5 gap-3">
          {images.map((src, i) => (
            <li key={src + i}>
              <button
                onClick={() => setActive(i)}
                aria-label={`Ver imagem ${i + 1}`}
                aria-current={i === active}
                className={`aspect-square w-full cursor-pointer overflow-hidden rounded-xl border-2 transition-all duration-300 ${
                  i === active
                    ? "border-neon"
                    : "border-line opacity-60 hover:opacity-100"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" className="h-full w-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
