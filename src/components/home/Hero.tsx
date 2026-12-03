"use client";

import Link from "next/link";
import { useRef } from "react";
import { ArrowRight, ShieldCheck, Sparkles, Truck } from "lucide-react";
import { gsap, useGSAP, MQ } from "@/lib/motion";
import AnimatedText from "@/components/motion/AnimatedText";
import Magnetic from "@/components/motion/Magnetic";

export default function Hero({ city, uf }: { city: string; uf: string }) {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MQ.motion, () => {
        gsap.to("[data-orb='a']", {
          x: 70,
          y: -40,
          duration: 9,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        });
        gsap.to("[data-orb='b']", {
          x: -80,
          y: 50,
          duration: 11,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section
      ref={root}
      className="relative mt-6 overflow-hidden rounded-[2rem] border border-line bg-surface/60 px-6 py-20 text-center sm:py-28"
    >
      <div className="bg-grid absolute inset-0" aria-hidden="true" />
      <div
        data-orb-wrap="a"
        className="pointer-events-none absolute -left-24 -top-28"
        aria-hidden="true"
      >
        <div data-orb="a" className="h-96 w-96 rounded-full bg-neon/20 blur-[120px]" />
      </div>
      <div
        data-orb-wrap="b"
        className="pointer-events-none absolute -bottom-36 -right-20"
        aria-hidden="true"
      >
        <div data-orb="b" className="h-[28rem] w-[28rem] rounded-full bg-[#92502c]/25 blur-[130px]" />
      </div>

      <div className="relative mx-auto max-w-3xl">
        <p
          data-reveal="fade"
          className="mb-5 inline-flex items-center gap-2 rounded-full border border-neon/30 bg-neon/5 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.28em] text-neon"
        >
          <Sparkles size={13} /> Curadoria premium
        </p>
        <AnimatedText
          as="h1"
          text="Sua próxima experiência começa aqui"
          accent={["experiência"]}
          delay={0.1}
          className="text-4xl font-bold leading-[1.08] sm:text-6xl"
        />
        <p
          data-reveal=""
          data-delay="0.55"
          className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-neutral-400"
        >
          Produtos selecionados, atendimento próximo e reserva online simples.
          Escolha seus favoritos e finalize com a gente.
        </p>
        <div
          data-reveal=""
          data-delay="0.7"
          className="mt-10 flex flex-wrap items-center justify-center gap-3"
        >
          <Magnetic>
            <Link href="/produtos" className="btn !px-8 !py-3.5">
              Ver produtos <ArrowRight size={17} />
            </Link>
          </Magnetic>
          <Magnetic>
            <Link href="/categorias" className="btn btn-ghost !px-8 !py-3.5">
              Explorar categorias
            </Link>
          </Magnetic>
        </div>
        <div
          data-reveal="fade"
          data-delay="0.9"
          className="mx-auto mt-12 grid max-w-2xl grid-cols-1 gap-3 text-left sm:grid-cols-3"
        >
          {[
            [Truck, "Frete grátis", "Em toda a região atendida"],
            [ShieldCheck, "Compra segura", "Reserva protegida"],
            [Sparkles, "Atendimento", "Direto no WhatsApp"],
          ].map(([Icon, title, desc]) => (
            <div
              key={title as string}
              className="flex items-center gap-3 rounded-2xl border border-line bg-background/40 p-4"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-neon/10 text-neon">
                <Icon size={19} />
              </span>
              <div>
                <p className="text-sm font-semibold">{title as string}</p>
                <p className="text-xs text-neutral-500">{desc as string}</p>
              </div>
            </div>
          ))}
        </div>
        <p data-reveal="fade" data-delay="1" className="mt-8 text-xs text-neutral-600">
          Atendimento em {city}/{uf} · Pix ou dinheiro
        </p>
      </div>
    </section>
  );
}
