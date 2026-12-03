"use client";

import Link from "next/link";
import { MessageCircle, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { formatBRL } from "@/lib/format";
import { knownStockQuantity } from "@/lib/stock";
import ProductImage from "@/components/ProductImage";
import CouponBox from "@/components/coupon/CouponBox";
import CompleteOrder from "@/components/product/CompleteOrder";
import { track } from "@/components/analytics/track";
import { discountInfo } from "@/lib/pricing";
import { useEffect, useState } from "react";

export default function CartView() {
  const { ready, items, totalCents, updateQuantity, removeItem, clearCart } = useCart();
  const [discountCents, setDiscountCents] = useState(0);
  const [whatsapp, setWhatsapp] = useState<string | null>(null);
  const totalSavingsCents = items.reduce(
    (sum, i) =>
      sum +
      (discountInfo(i.unitPriceCents, i.compareAtPriceCents)?.savingsCents ?? 0) *
        i.quantity,
    0,
  );

  if (!ready) return <div className="min-h-[40vh]" />;

  if (items.length === 0)
    return (
      <div data-reveal="" className="rounded-3xl border border-dashed border-line py-24 text-center">
        <ShoppingBag className="mx-auto text-neutral-700" size={48} strokeWidth={1.25} />
        <p className="mt-4 text-neutral-400">Seu carrinho está vazio.</p>
        <Link href="/produtos" className="btn mt-6">
          Ver produtos
        </Link>
      </div>
    );

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
      <ul className="space-y-3">
        {items.map((i) => (
          <li
            key={`${i.productId}-${i.variant ?? ""}`}
            data-reveal=""
            className="flex gap-4 rounded-2xl border border-line bg-surface p-4"
          >
            <Link
              href={`/produto/${i.slug}`}
              className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-background"
            >
              <ProductImage src={i.imageUrl} alt={i.name} iconSize={28} />
            </Link>
            <div className="flex min-w-0 flex-1 flex-col">
              <Link
                href={`/produto/${i.slug}`}
                className="line-clamp-2 font-medium transition-colors hover:text-neon"
              >
                {i.name}
              </Link>
              {i.variant && <p className="text-xs text-neutral-500">{i.variant}</p>}
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-neutral-400">
                {discountInfo(i.unitPriceCents, i.compareAtPriceCents) ? (
                  <>
                    <span className="text-xs text-neutral-500 line-through">
                      {formatBRL(i.compareAtPriceCents ?? 0)}
                    </span>
                    <span>{formatBRL(i.unitPriceCents)} cada</span>
                  </>
                ) : (
                  <span>{formatBRL(i.unitPriceCents)} cada</span>
                )}
              </div>
              <p className="text-[11px] text-neutral-500">
                {knownStockQuantity(i) === null
                  ? "Estoque confirmado na reserva"
                  : `${knownStockQuantity(i)} em estoque`}
              </p>
              <div className="mt-auto flex items-center gap-3 pt-3">
                <div className="flex items-center rounded-lg border border-line">
                  <button
                    aria-label="Diminuir"
                    className="cursor-pointer p-2 hover:text-neon"
                    onClick={() => updateQuantity(i.productId, i.quantity - 1, i.variant)}
                  >
                    <Minus size={14} />
                  </button>
                  <span className="w-8 text-center text-sm">{i.quantity}</span>
                  <button
                    aria-label="Aumentar"
                    className="cursor-pointer p-2 hover:text-neon"
                    onClick={() => updateQuantity(i.productId, i.quantity + 1, i.variant)}
                    disabled={(knownStockQuantity(i) ?? 99) <= i.quantity}
                    aria-disabled={(knownStockQuantity(i) ?? 99) <= i.quantity}
                  >
                    <Plus size={14} />
                  </button>
                </div>
                <button
                  aria-label="Remover"
                  className="cursor-pointer text-neutral-500 transition-colors hover:text-red-400"
                  onClick={() => removeItem(i.productId, i.variant)}
                >
                  <Trash2 size={18} />
                </button>
                <p className="ml-auto font-semibold text-neon">
                  {formatBRL(i.unitPriceCents * i.quantity)}
                </p>
              </div>
            </div>
          </li>
        ))}
        <li>
          <button
            onClick={clearCart}
            className="cursor-pointer text-xs text-neutral-500 underline-offset-4 hover:text-red-400 hover:underline"
          >
            Esvaziar carrinho
          </button>
        </li>
      </ul>

      <div className="space-y-6">
        <aside
          data-reveal=""
          data-delay="0.15"
          className="h-fit space-y-4 rounded-2xl border border-line bg-surface p-6 lg:sticky lg:top-32"
        >
          <h2 className="font-display text-lg font-semibold">Resumo</h2>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-neutral-400">Subtotal</span>
            <span>{formatBRL(totalCents)}</span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-neutral-400">Entrega</span>
            <span className="text-right text-emerald-400">Grátis</span>
          </div>
          {totalSavingsCents > 0 && (
            <div className="flex justify-between gap-3 text-emerald-400">
              <span>Economia nos produtos</span>
              <span>−{formatBRL(totalSavingsCents)}</span>
            </div>
          )}
          {discountCents > 0 && (
            <div className="flex justify-between gap-3 text-emerald-400">
              <span>Desconto</span>
              <span>−{formatBRL(discountCents)}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-line pt-3 text-lg font-bold">
            <span>Total</span>
            <span className="text-neon">
              {formatBRL(Math.max(0, totalCents - discountCents))}
            </span>
          </div>
        </div>
        <details className="rounded-lg border border-line bg-background/40 px-3 py-2">
            <summary className="cursor-pointer list-none text-sm text-neutral-400 transition-colors hover:text-neon">
              Tem um cupom de desconto?
            </summary>
            <div className="pt-3">
              <CouponBox compact subtotalCents={totalCents} onDiscount={setDiscountCents} />
            </div>
          </details>
          <Link
            href="/reserva"
            className="btn w-full !py-3.5"
          >
            Finalizar reserva
          </Link>
          {whatsapp && (
            <a
              href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(
                [
                  "Olá! Quero finalizar este pedido:",
                  ...items.map(
                    (i) =>
                      `• ${i.quantity}× ${i.name}${i.variant ? ` (${i.variant})` : ""}`,
                  ),
                  `Total: ${formatBRL(Math.max(0, totalCents - discountCents))}`,
                ].join("\n"),
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => track("whatsapp_click")}
              className="btn btn-ghost w-full !border-[#25d366]/40 !text-[#25d366]"
            >
              <MessageCircle size={16} /> Finalizar pelo WhatsApp
            </a>
          )}
          <Link href="/produtos" className="btn btn-ghost w-full">
            Continuar comprando
          </Link>
          <p className="text-xs text-neutral-500">
            Pagamento por Pix ou dinheiro. No checkout você escolhe a entrega
            padrão ou combina outra forma pelo WhatsApp.
          </p>
        </aside>
        <CompleteOrder productIds={items.map((i) => i.productId)} />
      </div>
    </div>
  );
}
