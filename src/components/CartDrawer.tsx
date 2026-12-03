"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Minus, Package, Plus, Trash2 } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { formatBRL } from "@/lib/format";
import { knownStockQuantity } from "@/lib/stock";
import Drawer from "@/components/ui/Drawer";

export default function CartDrawer() {
  const { items, isOpen, closeCart, totalCents, updateQuantity, removeItem } =
    useCart();
  const router = useRouter();

  return (
    <Drawer
      open={isOpen}
      onClose={closeCart}
      title="Sua reserva"
      footer={
        <div className="space-y-3">
          <div className="flex justify-between text-sm">
            <span className="text-neutral-400">Subtotal</span>
            <span className="font-semibold">{formatBRL(totalCents)}</span>
          </div>
          <button
            className="btn w-full"
            disabled={items.length === 0}
            onClick={() => {
              closeCart();
              router.push("/reserva");
            }}
          >
            Solicitar reserva
          </button>
          <Link
            href="/carrinho"
            onClick={closeCart}
            className="btn btn-ghost w-full"
          >
            Ver carrinho completo
          </Link>
        </div>
      }
    >
      <div className="space-y-3">
        {items.length === 0 && (
          <p className="py-16 text-center text-sm text-neutral-500">
            Nenhum item na reserva.
          </p>
        )}
        {items.map((i) => (
          <div
            key={`${i.productId}-${i.variant ?? ""}`}
            data-drawer-item
            className="flex gap-3 rounded-xl border border-line p-3"
          >
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-background text-neutral-700">
              {i.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={i.imageUrl} alt={i.name} className="h-full w-full object-cover" />
              ) : (
                <Package size={22} />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <Link
                href={`/produto/${i.slug}`}
                onClick={closeCart}
                className="block truncate text-sm font-medium hover:text-neon"
              >
                {i.name}
              </Link>
              {i.variant && <p className="text-xs text-neutral-500">{i.variant}</p>}
              <div className="flex flex-wrap items-center gap-1.5">
                {i.compareAtPriceCents &&
                  i.compareAtPriceCents > i.unitPriceCents && (
                    <span className="text-[11px] text-neutral-500 line-through">
                      {formatBRL(i.compareAtPriceCents)}
                    </span>
                  )}
                <p className="text-sm text-neon">{formatBRL(i.unitPriceCents)}</p>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <button
                  aria-label="Diminuir"
                  className="cursor-pointer rounded border border-line p-1 hover:border-neon"
                  onClick={() => updateQuantity(i.productId, i.quantity - 1, i.variant)}
                >
                  <Minus size={14} />
                </button>
                <span className="w-6 text-center text-sm">{i.quantity}</span>
                <button
                  aria-label="Aumentar"
                  className="cursor-pointer rounded border border-line p-1 hover:border-neon"
                  onClick={() => updateQuantity(i.productId, i.quantity + 1, i.variant)}
                  disabled={(knownStockQuantity(i) ?? 99) <= i.quantity}
                  aria-disabled={(knownStockQuantity(i) ?? 99) <= i.quantity}
                >
                  <Plus size={14} />
                </button>
                <button
                  aria-label="Remover"
                  className="ml-auto cursor-pointer text-neutral-500 hover:text-red-400"
                  onClick={() => removeItem(i.productId, i.variant)}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </Drawer>
  );
}
