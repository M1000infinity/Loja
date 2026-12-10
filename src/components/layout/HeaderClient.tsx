"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Menu, Search, ShoppingBag } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { gsap, ScrollTrigger, useGSAP, MQ, EASE } from "@/lib/motion";
import Drawer from "@/components/ui/Drawer";

type Cat = { id: string; name: string; slug: string };

const NAV = [
  ["/", "Início"],
  ["/produtos", "Produtos"],
  ["/disponiveis", "Disponíveis"],
  ["/em-breve", "Em breve"],
  ["/como-comprar", "Como comprar"],
  ["/contato", "Contato"],
  ["/indicacoes", "Indique e ganhe"],
] as const;

function SearchForm({ className = "" }: { className?: string }) {
  return (
    <form action="/produtos" method="get" role="search" className={className}>
      <div className="relative">
        <Search
          size={16}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500"
        />
        <input
          name="q"
          type="search"
          placeholder="Buscar produtos"
          aria-label="Buscar produtos"
          className="input !rounded-full !border-line !bg-surface !py-2.5 !pl-9"
        />
      </div>
    </form>
  );
}

export default function HeaderClient({
  storeName,
  categories,
}: {
  storeName: string;
  categories: Cat[];
}) {
  const { itemCount, openCart } = useCart();
  const pathname = usePathname();
  const headerRef = useRef<HTMLElement>(null);
  const badgeRef = useRef<HTMLSpanElement>(null);
  const firstCount = useRef(true);
  const [menu, setMenu] = useState(false);

  // Esconde ao rolar para baixo, mostra ao rolar para cima.
  useGSAP(
    () => {
      const el = headerRef.current;
      if (!el) return;
      const mm = gsap.matchMedia();
      mm.add(MQ.motion, () => {
        const to = (y: number) =>
          gsap.to(el, { yPercent: y, duration: 0.5, ease: EASE.smooth, overwrite: true });
        const st = ScrollTrigger.create({
          start: 140,
          end: "max",
          onUpdate: (self) => {
            if (el.contains(document.activeElement)) return;
            to(self.direction === 1 ? -100 : 0);
          },
          onLeaveBack: () => to(0),
        });
        return () => {
          st.kill();
          gsap.set(el, { clearProps: "transform" });
        };
      });
      return () => mm.revert();
    },
    { scope: headerRef },
  );

  // "Pulo" do contador quando o carrinho muda.
  useEffect(() => {
    if (firstCount.current) {
      firstCount.current = false;
      return;
    }
    if (!badgeRef.current) return;
    gsap.fromTo(
      badgeRef.current,
      { scale: 1.9 },
      { scale: 1, duration: 0.8, ease: EASE.pop },
    );
  }, [itemCount]);

  // Fecha o menu ao trocar de rota (ajuste de estado durante o render,
  // sem setState em efeito).
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    if (menu) setMenu(false);
  }

  const active = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <>
      <header
        ref={headerRef}
        className="sticky top-0 z-40 border-b border-line/80 bg-background/90 backdrop-blur-xl"
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4">
          <button
            onClick={() => setMenu(true)}
            aria-label="Abrir menu"
            className="flex min-h-11 min-w-11 items-center justify-center rounded-xl cursor-pointer text-neutral-300 hover:text-neon lg:hidden"
          >
            <Menu size={22} />
          </button>
          <Link href="/" className="font-display text-2xl font-bold tracking-tight">
            {storeName}
            <span className="text-neon">.</span>
          </Link>

          <SearchForm className="mx-auto hidden w-full max-w-md sm:block" />

          <button
            id="cart-button"
            onClick={openCart}
            aria-label={`Abrir carrinho (${itemCount} itens)`}
            className="relative ml-auto flex min-h-11 min-w-11 items-center justify-center cursor-pointer rounded-full p-2 text-neutral-300 transition-colors hover:text-neon sm:ml-0"
          >
            <ShoppingBag size={22} />
            {itemCount > 0 && (
              <span
                ref={badgeRef}
                className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-neon px-1 text-[11px] font-bold text-[#1a1206]"
              >
                {itemCount}
              </span>
            )}
          </button>
        </div>

        <div className="mx-auto px-4 pb-3 sm:hidden">
          <SearchForm />
        </div>

        <nav
          aria-label="Principal"
          className="hidden border-t border-line/70 lg:block"
        >
          <ul className="mx-auto flex h-11 max-w-7xl items-center gap-8 px-4 text-sm">
            <li>
              <Link
                href="/"
                aria-current={active("/") ? "page" : undefined}
                className="link-u text-neutral-300 hover:text-white"
              >
                Início
              </Link>
            </li>
            <li className="group relative">
              <Link
                href="/categorias"
                aria-current={active("/categori") ? "page" : undefined}
                className="link-u inline-flex items-center gap-1 text-neutral-300 hover:text-white"
              >
                Categorias
                <ChevronDown
                  size={14}
                  className="transition-transform duration-300 group-hover:rotate-180"
                />
              </Link>
              <div className="invisible absolute left-0 top-full z-50 pt-3 opacity-0 transition-all duration-300 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 translate-y-2">
                <div className="min-w-56 rounded-xl border border-line bg-surface p-2 shadow-2xl shadow-black/60">
                  {categories.map((c) => (
                    <Link
                      key={c.id}
                      href={`/categoria/${c.slug}`}
                      className="block rounded-lg px-3 py-2 text-sm text-neutral-300 transition-colors hover:bg-white/5 hover:text-neon"
                    >
                      {c.name}
                    </Link>
                  ))}
                  <Link
                    href="/categorias"
                    className="mt-1 block rounded-lg border-t border-line px-3 py-2 text-sm text-neon"
                  >
                    Ver todas →
                  </Link>
                </div>
              </div>
            </li>
            {NAV.slice(1).map(([href, label]) => (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active(href) ? "page" : undefined}
                  className="link-u text-neutral-300 hover:text-white"
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <Drawer open={menu} onClose={() => setMenu(false)} side="left" title="Menu">
        <nav className="flex flex-col">
          {NAV.slice(0, 2).map(([href, label]) => (
            <Link
              key={href}
              href={href}
              data-drawer-item
              className="border-b border-line py-3.5 text-lg font-medium"
            >
              {label}
            </Link>
          ))}
          <p data-drawer-item className="pb-1 pt-5 text-xs uppercase tracking-widest text-neutral-500">
            Categorias
          </p>
          {categories.map((c) => (
            <Link
              key={c.id}
              href={`/categoria/${c.slug}`}
              data-drawer-item
              className="py-2.5 text-neutral-300 hover:text-neon"
            >
              {c.name}
            </Link>
          ))}
          <p data-drawer-item className="pb-1 pt-5 text-xs uppercase tracking-widest text-neutral-500">
            Mais
          </p>
          {NAV.slice(2).map(([href, label]) => (
            <Link
              key={href}
              href={href}
              data-drawer-item
              className="py-2.5 text-neutral-300 hover:text-neon"
            >
              {label}
            </Link>
          ))}
        </nav>
      </Drawer>
    </>
  );
}
