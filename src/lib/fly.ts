import { gsap, prefersReducedMotion } from "@/lib/motion";

/**
 * "Voar para o carrinho": um ponto neon sai do botão e descreve um arco
 * até o ícone do carrinho (x e y com easings diferentes = trajetória curva).
 */
export function flyToCart(from: HTMLElement | null, done?: () => void) {
  const target = document.getElementById("cart-button");
  if (!from || !target || prefersReducedMotion()) {
    done?.();
    return;
  }
  const a = from.getBoundingClientRect();
  const b = target.getBoundingClientRect();
  const size = 26;

  const dot = document.createElement("div");
  Object.assign(dot.style, {
    position: "fixed",
    left: `${a.left + a.width / 2 - size / 2}px`,
    top: `${a.top + a.height / 2 - size / 2}px`,
    width: `${size}px`,
    height: `${size}px`,
    borderRadius: "9999px",
    background: "#d8a24a",
    boxShadow: "0 0 28px rgba(216,162,74,.85)",
    zIndex: "9999",
    pointerEvents: "none",
  });
  document.body.appendChild(dot);

  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);

  const tl = gsap.timeline({
    onComplete: () => {
      dot.remove();
      done?.();
    },
  });
  tl.fromTo(
    dot,
    { scale: 0.4, opacity: 0 },
    { scale: 1, opacity: 1, duration: 0.18, ease: "power2.out" },
  )
    .to(dot, { x: dx, duration: 0.75, ease: "power1.in" }, ">")
    .to(dot, { y: dy, duration: 0.75, ease: "power2.out" }, "<")
    .to(dot, { scale: 0.25, duration: 0.75, ease: "power1.in" }, "<");
}
