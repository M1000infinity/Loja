"use client";

import Link from "next/link";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { formatBRL } from "@/lib/format";
import { knownStockQuantity } from "@/lib/stock";
import ProductImage from "@/components/ProductImage";

export default function CartView() {
  const { ready, items, totalCents, updateQuantity, removeItem, clearCart } = useCart();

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
              <p className="mt-1 text-sm text-neutral-400">{formatBRL(i.unitPriceCents)} cada</p>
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
            <span className="text-right text-neutral-300">A combinar</span>
          </div>
          <div className="flex justify-between border-t border-line pt-3 text-lg font-bold">
            <span>Total</span>
            <span className="text-neon">{formatBRL(totalCents)}</span>
          </div>
        </div>
        <Link href="/reserva" className="btn w-full !py-3.5">
          Finalizar reserva
        </Link>
        <Link href="/produtos" className="btn btn-ghost w-full">
          Continuar comprando
        </Link>
        <p className="text-xs text-neutral-500">
          Pagamento por Pix ou dinheiro. Entrega/retirada e eventual taxa de
          deslocamento são combinadas pelo WhatsApp.
        </p>
      </aside>
    </div>
  );
}
