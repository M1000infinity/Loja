"use client";

import Link from "next/link";
import { useRef } from "react";
import { gsap, useGSAP, MQ } from "@/lib/motion";
import AnimatedText from "@/components/motion/AnimatedText";
import Magnetic from "@/components/motion/Magnetic";

export default function Hero({ city, uf }: { city: string; uf: string }) {
  const root = useRef<HTMLElement>(null);
  const content = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      // Movimento ambiente + parallax de scroll (só com movimento permitido)
      mm.add(MQ.motion, () => {
        gsap.to("[data-orb='a']", {
          x: 70, y: -40, duration: 9, repeat: -1, yoyo: true, ease: "sine.inOut",
        });
        gsap.to("[data-orb='b']", {
          x: -80, y: 50, duration: 11, repeat: -1, yoyo: true, ease: "sine.inOut",
        });
        gsap.to(content.current, {
          yPercent: -14,
          opacity: 0.1,
          ease: "none",
          scrollTrigger: {
            trigger: root.current,
            start: "top top",
            end: "bottom top",
            scrub: true,
          },
        });
      });

      // Parallax de mouse nos "orbs" (somente ponteiro fino)
      mm.add(MQ.fine, () => {
        const el = root.current;
        if (!el) return;
        const ax = gsap.quickTo("[data-orb-wrap='a']", "x", { duration: 1.4, ease: "power3.out" });
        const ay = gsap.quickTo("[data-orb-wrap='a']", "y", { duration: 1.4, ease: "power3.out" });
        const bx = gsap.quickTo("[data-orb-wrap='b']", "x", { duration: 1.8, ease: "power3.out" });
        const by = gsap.quickTo("[data-orb-wrap='b']", "y", { duration: 1.8, ease: "power3.out" });
        const move = (e: MouseEvent) => {
          const r = el.getBoundingClientRect();
          const nx = (e.clientX - r.left) / r.width - 0.5;
          const ny = (e.clientY - r.top) / r.height - 0.5;
          ax(nx * 90); ay(ny * 90);
          bx(nx * -120); by(ny * -120);
        };
        el.addEventListener("mousemove", move);
        return () => el.removeEventListener("mousemove", move);
      });

      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section
      ref={root}
      className="relative mt-6 overflow-hidden rounded-3xl border border-line bg-surface/40 px-6 py-24 text-center sm:py-36"
    >
      <div className="bg-grid absolute inset-0" aria-hidden="true" />
      <div data-orb-wrap="a" className="pointer-events-none absolute -left-20 -top-24" aria-hidden="true">
        <div data-orb="a" className="h-80 w-80 rounded-full bg-neon/20 blur-[110px]" />
      </div>
      <div data-orb-wrap="b" className="pointer-events-none absolute -bottom-32 -right-16" aria-hidden="true">
        <div data-orb="b" className="h-96 w-96 rounded-full bg-emerald-500/15 blur-[120px]" />
      </div>

      <div ref={content} className="relative">
        <p
          data-reveal="fade"
          className="mb-5 text-xs font-semibold uppercase tracking-[0.3em] text-neon"
        >
          Reservas online
        </p>
        <AnimatedText
          as="h1"
          text="Catálogo online"
          accent={["online"]}
          delay={0.1}
          className="text-5xl font-bold leading-[1.05] sm:text-7xl"
        />
        <p
          data-reveal=""
          data-delay="0.55"
          className="mx-auto mt-6 max-w-md text-neutral-400"
        >
          Escolha seus produtos e solicite sua reserva.
        </p>
        <div
          data-reveal=""
          data-delay="0.7"
          className="mt-10 flex flex-wrap items-center justify-center gap-3"
        >
          <Magnetic>
            <Link href="/categorias" className="btn !px-7 !py-3.5">
              Ver categorias
            </Link>
          </Magnetic>
          <Magnetic>
            <Link href="/produtos" className="btn btn-ghost !px-7 !py-3.5">
              Ver produtos
            </Link>
          </Magnetic>
        </div>
        <p data-reveal="fade" data-delay="0.9" className="mt-8 text-xs text-neutral-500">
          Pix · Dinheiro · Entrega em {city}/{uf}
        </p>
      </div>
    </section>
  );
}
