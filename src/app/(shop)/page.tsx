import Link from "next/link";
import { and, asc, eq, gt, sql } from "drizzle-orm";
import { ArrowRight } from "lucide-react";
import { db } from "@/db";
import { categories, products } from "@/db/schema";
import { getSettings } from "@/lib/config";
import { queryProducts, type CatalogQuery } from "@/lib/catalog";
import Hero from "@/components/home/Hero";
import HeroCarousel from "@/components/home/HeroCarousel";
import { listActiveBanners } from "@/lib/banners";
import Marquee from "@/components/motion/Marquee";
import ProductCard from "@/components/ProductCard";
import CategoryCard from "@/components/ui/CategoryCard";
import SectionHeader from "@/components/ui/SectionHeader";

const base: CatalogQuery = { sort: "recent", page: 1, limit: 8, view: "grid" };

const STEPS = [
  ["01", "Escolha", "Navegue pelas categorias e escolha seus produtos."],
  ["02", "Reserve", "Escolha a entrega padrão ou combine outra forma. Sem CPF."],
  ["03", "Receba", "Pague por Pix ou dinheiro e combine os detalhes pelo WhatsApp."],
] as const;

export default async function HomePage() {
  const { delivery } = getSettings();
  const [bannerList, cats, available, preorder, offers] = await Promise.all([
    listActiveBanners(),
    db
      .select()
      .from(categories)
      .where(eq(categories.isActive, true))
      .orderBy(asc(categories.displayOrder))
      .limit(6),
    queryProducts({ ...base, status: "available" }),
    queryProducts({ ...base, status: "preorder", limit: 4 }),
    db
      .select()
      .from(products)
      .where(
        and(
          eq(products.isActive, true),
          gt(products.stockQuantity, 0),
          sql`${products.compareAtPriceCents} is not null`,
          sql`${products.compareAtPriceCents} > ${products.priceCents}`,
        ),
      )
      .orderBy(asc(products.createdAt))
      .limit(8),
  ]);

  return (
    <>
      {bannerList.length > 0 ? (
        <HeroCarousel
          banners={bannerList.map((b) => ({
            id: b.id,
            title: b.title,
            subtitle: b.subtitle,
            imageUrl: b.imageUrl,
            ctaLabel: b.ctaLabel,
            ctaHref: b.ctaHref,
          }))}
        />
      ) : (
        <Hero city={delivery.city} uf={delivery.uf} />
      )}

      <div className="-mx-4 mt-10">
        <Marquee
          items={[
            "Pagamento via Pix",
            "Pagamento em dinheiro",
            "Entrega padrão ou a combinar",
            "Atendimento pelo WhatsApp",
            "Reserva online",
          ]}
        />
      </div>

      {offers.length > 0 && (
        <section className="pt-20">
          <SectionHeader
            eyebrow="Economize"
            title="Ofertas"
            href="/produtos"
            linkLabel="Ver todas"
          />
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {offers.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      <section className="pt-20">
        <SectionHeader eyebrow="Explore" title="Categorias" href="/categorias" linkLabel="Ver todas" />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {cats.map((c, i) => (
            <CategoryCard key={c.id} name={c.name} slug={c.slug} imageUrl={c.imageUrl} index={i} />
          ))}
        </div>
        {cats.length === 0 && <p className="text-sm text-neutral-500">Nenhuma categoria.</p>}
      </section>

      <section className="pt-20">
        <SectionHeader eyebrow="Agora" title="Disponíveis" href="/disponiveis" />
        {available.items.length === 0 ? (
          <p className="text-sm text-neutral-500">Nenhum produto disponível.</p>
        ) : (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {available.items.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>

      <section className="pt-20">
        <SectionHeader eyebrow="Novidades" title="Em breve" href="/em-breve" />
        {preorder.items.length === 0 ? (
          <p className="text-sm text-neutral-500">Nenhum produto em breve.</p>
        ) : (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {preorder.items.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>

      <section className="pt-20">
        <SectionHeader eyebrow="Passo a passo" title="Como funciona" href="/como-comprar" linkLabel="Saiba mais" />
        <div className="grid gap-4 md:grid-cols-3">
          {STEPS.map(([n, title, text]) => (
            <Link
              key={n}
              href="/como-comprar"
              data-reveal=""
              className="group relative overflow-hidden rounded-2xl border border-line bg-surface p-6 transition-[border-color] duration-500 hover:border-neon/60"
            >
              <span className="font-display text-5xl font-bold text-white/[0.06] transition-colors duration-500 group-hover:text-neon/20">
                {n}
              </span>
              <h3 className="mt-3 font-display text-lg font-semibold">{title}</h3>
              <p className="mt-1 text-sm text-neutral-400">{text}</p>
              <ArrowRight
                size={18}
                className="absolute bottom-6 right-6 text-neutral-600 transition-all duration-300 group-hover:translate-x-1 group-hover:text-neon"
              />
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
