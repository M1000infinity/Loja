"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BellRing, Check, MessageCircle, ShoppingBag } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { flyToCart } from "@/lib/fly";
import { formatBRL, formatDate } from "@/lib/format";
import { gsap, useGSAP, EASE, prefersReducedMotion } from "@/lib/motion";
import { canPurchase, stockQuantity } from "@/lib/stock";
import { track } from "@/components/analytics/track";

type Props = {
  product: {
    id: string;
    slug: string;
    name: string;
    imageUrl: string | null;
    priceCents: number;
    compareAtPriceCents?: number | null;
    stockStatus: string;
    stockQuantity?: number | null;
    expectedDate: string | null;
  };
  variants: string[];
  whatsappHref: string | null;
};

function NotifyModal({
  productId,
  onClose,
}: {
  productId: string;
  onClose: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [phone, setPhone] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      gsap.from("[data-modal-overlay]", { opacity: 0, duration: 0.35 });
      gsap.from("[data-modal-card]", {
        opacity: 0, y: 40, scale: 0.94, duration: 0.7, ease: EASE.out,
      });
    },
    { scope: root },
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function submit() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/avise-me", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, whatsapp: phone }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao enviar.");
      setMsg({ ok: true, text: "Pronto! Avisaremos você pelo WhatsApp." });
      setPhone("");
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div ref={root} className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div data-modal-overlay onClick={onClose} className="absolute inset-0 bg-black/75 backdrop-blur-sm" />
      <div
        data-modal-card
        role="dialog"
        aria-modal="true"
        aria-label="Avise-me"
        className="relative w-full max-w-sm rounded-2xl border border-line bg-surface p-6"
      >
        <h3 className="text-lg font-semibold">Avise-me</h3>
        <p className="mt-1 text-sm text-neutral-400">
          Informe seu WhatsApp para ser avisado quando voltar.
        </p>
        <input
          className="input mt-4"
          placeholder="(54) 99999-9999"
          inputMode="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          autoFocus
        />
        {msg && (
          <p className={`mt-2 text-sm ${msg.ok ? "text-neon" : "text-red-400"}`}>{msg.text}</p>
        )}
        <div className="mt-4 flex gap-2">
          <button className="btn flex-1" disabled={busy} onClick={submit}>
            Enviar
          </button>
          <button className="btn btn-ghost" onClick={onClose}>
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}

export default function BuyBox({ product, variants, whatsappHref }: Props) {
  const { addItem, openCart } = useCart();
  const router = useRouter();
  const [variant, setVariant] = useState(variants[0] ?? "");
  const [qty, setQty] = useState(1);
  const [modal, setModal] = useState(false);
  const [added, setAdded] = useState(false);
  const [showBar, setShowBar] = useState(false);
  const ctaWrap = useRef<HTMLDivElement>(null);
  const ctaBtn = useRef<HTMLButtonElement>(null);
  const barBtn = useRef<HTMLButtonElement>(null);
const available = canPurchase(product);
  const soldOut = !available;
  const maxQty = Math.max(1, Math.min(99, stockQuantity(product)));

  // Barra fixa no mobile: aparece quando o botão principal sai da tela.
  useEffect(() => {
    const el = ctaWrap.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => setShowBar(!e.isIntersecting && e.boundingClientRect.top < 0),
      { threshold: 0 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const add = () => {
    track("add_to_cart", product.id);
    addItem(
      {
        productId: product.id,
        slug: product.slug,
        name: product.name,
        variant: variant || undefined,
        imageUrl: product.imageUrl,
        unitPriceCents: product.priceCents,
        compareAtPriceCents: product.compareAtPriceCents ?? null,
        stockQuantity: stockQuantity(product),
      },
      qty,
    );
  };

  const handleAdd = (source: HTMLElement | null) => {
    if (soldOut) return setModal(true);
    add();
    setAdded(true);
    setTimeout(() => setAdded(false), 1800);
    flyToCart(source, openCart);
  };

  const label =
    product.stockStatus === "preorder"
      ? `Reservar para ${formatDate(product.expectedDate) || "data a definir"}`
      : "Adicionar à reserva";

  const cta = (ref: React.Ref<HTMLButtonElement>, className = "") => (
    <button
      ref={ref}
      className={`btn ${className}`}
      onClick={(e) => handleAdd(e.currentTarget)}
    >
      {soldOut ? (
        <>
          <BellRing size={18} /> Avise-me
        </>
      ) : added ? (
        <>
          <Check size={18} /> Adicionado
        </>
      ) : (
        <>
          <ShoppingBag size={18} /> {label}
        </>
      )}
    </button>
  );

  return (
    <div className="mt-7 space-y-6">
      {variants.length > 0 && (
        <div>
          <p className="mb-2 text-sm text-neutral-400">
            Variante: <span className="text-white">{variant}</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {variants.map((v) => (
              <button
                key={v}
                onClick={() => setVariant(v)}
                aria-pressed={variant === v}
                className={`cursor-pointer rounded-xl border px-4 py-2 text-sm transition-all duration-300 ${
                  variant === v
                    ? "border-neon bg-neon/10 text-neon"
                    : "border-line text-neutral-300 hover:border-neutral-500"
                }`}
              >
                {v}
              </button>
            ))}
          </div>
        </div>
      )}

      <div ref={ctaWrap} className="space-y-3">
        <div className="flex items-stretch gap-3">
          {!soldOut && (
            <div className="flex items-center rounded-xl border border-line">
              <button
                aria-label="Diminuir"
                className="cursor-pointer px-4 py-3 text-lg text-neutral-300 hover:text-neon"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
              >
                −
              </button>
              <span className="w-8 text-center text-sm font-medium" aria-live="polite">
                {qty}
              </span>
              <button
                aria-label="Aumentar"
                className="cursor-pointer px-4 py-3 text-lg text-neutral-300 hover:text-neon"
                onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
              >
                +
              </button>
            </div>
          )}
          {cta(ctaBtn, "flex-1 !py-3.5")}
        </div>

        {!soldOut && (
          <p className="text-xs text-neutral-500">
            {stockQuantity(product)} {stockQuantity(product) === 1 ? "unidade disponível" : "unidades disponíveis"}
          </p>
        )}

        {!soldOut && (
          <button
            className="btn btn-ghost w-full !py-3"
            onClick={() => {
              add();
              router.push("/reserva");
            }}
          >
            Reservar agora
          </button>
        )}

        {whatsappHref && (
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 py-1 text-sm text-neutral-400 transition-colors hover:text-[#25d366]"
          >
            <MessageCircle size={16} /> Tirar dúvidas no WhatsApp
          </a>
        )}
      </div>

      {/* Barra fixa (mobile) */}
      <div
        aria-hidden={!showBar}
        className={`fixed inset-x-0 bottom-0 z-40 border-t border-line bg-background/95 px-4 py-3 backdrop-blur-xl transition-transform duration-500 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] lg:hidden ${
          showBar ? "translate-y-0" : "translate-y-full"
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{product.name}</p>
            <p className="text-sm font-bold text-neon">{formatBRL(product.priceCents)}</p>
          </div>
          {cta(barBtn, "!px-5 !py-3")}
        </div>
      </div>

      {modal && <NotifyModal productId={product.id} onClose={() => setModal(false)} />}
    </div>
  );
}
