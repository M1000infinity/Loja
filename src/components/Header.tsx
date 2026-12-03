"use client";

import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { useCart } from "@/context/CartContext";

export default function Header() {
  const { itemCount, openCart } = useCart();
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link href="/" className="font-display text-lg font-bold">
          Loja<span className="text-neon">.</span>
        </Link>
        <nav className="flex items-center gap-6 text-sm">
          <Link href="/" className="text-neutral-300 hover:text-neon">
            Início
          </Link>
          <Link href="/#categorias" className="text-neutral-300 hover:text-neon">
            Categorias
          </Link>
          <button
            onClick={openCart}
            aria-label="Abrir carrinho"
            className="relative cursor-pointer text-neutral-300 hover:text-neon"
          >
            <ShoppingBag size={22} />
            {itemCount > 0 && (
              <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-neon px-1 text-[11px] font-bold text-[#1a1206]">
                {itemCount}
              </span>
            )}
          </button>
        </nav>
      </div>
    </header>
  );
}
