import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

/** Registro único dos plugins (seguro no App Router). */
if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, useGSAP);
}

/** Curvas de easing padronizadas: movimento "caro" = saída longa e suave. */
export const EASE = {
  out: "expo.out",
  smooth: "power3.out",
  inOut: "power3.inOut",
  pop: "elastic.out(1, 0.45)",
} as const;

export const MQ = {
  motion: "(prefers-reduced-motion: no-preference)",
  fine: "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
} as const;

export const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export { gsap, ScrollTrigger, useGSAP };
