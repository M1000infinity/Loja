import Link from "next/link";
import { and, asc, eq, gt, sql } from "drizzle-orm";
import { ArrowRight, Sparkles } from "lucide-react";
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
  const { delivery, storeName } = getSettings();
  // Preview local sem PostgreSQL: permite ver a vitrine e o fluxo de indicações
  // mesmo antes de conectar o banco. Checkout/catálogo reais pedem DATABASE_URL.
  if (!process.env.DATABASE_URL && process.env.NODE_ENV !== "production") {
    return <>
      <Hero city={delivery.city} uf={delivery.uf} />
      <section className="mt-8 grid gap-6 rounded-3xl border border-neon/30 bg-neon/5 p-6 sm:grid-cols-[1fr_auto] sm:items-center sm:p-8">
        <div><p className="text-xs font-semibold uppercase tracking-[.2em] text-neon">Novidade · Clube da loja</p><h2 className="mt-2 font-display text-2xl font-bold">Convide amigos, abra baús e ganhe presentes</h2><p className="mt-2 max-w-2xl text-sm leading-relaxed text-neutral-400">O novo programa conta somente compras confirmadas de novos clientes. Explore a página e veja os níveis de recompensa.</p></div>
        <Link href="/indicacoes" className="btn min-h-12">Ver o programa <ArrowRight size={17} /></Link>
      </section>
      <section className="my-10 rounded-2xl border border-dashed border-line p-6 text-center"><p className="text-sm font-semibold text-neutral-200">Prévia local da loja: {storeName}</p><p className="mt-2 text-xs leading-relaxed text-neutral-500">O banco PostgreSQL não está conectado neste workspace, então os produtos e o checkout reais não carregam aqui. Configure <code>DATABASE_URL</code> para ver os dados da loja. A página de indicações e seu design já estão disponíveis.</p></section>
    </>;
  }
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

      <section data-reveal="scale" className="referral-promo relative isolate mt-14 overflow-hidden rounded-[2rem] border border-neon/25 px-6 py-8 sm:mt-16 sm:px-10 sm:py-10">
        <div className="referral-promo-orb absolute -right-10 -top-24 -z-10 h-72 w-72 rounded-full bg-neon/20 blur-[90px]" />
        <div className="grid items-center gap-6 md:grid-cols-[1fr_auto]">
          <div><p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[.22em] text-neon"><Sparkles size={14} /> Clube de indicações</p><h2 className="mt-3 max-w-2xl font-display text-2xl font-bold sm:text-3xl">Amigos indicados. Baús destrancados. Presentes de verdade.</h2><p className="mt-3 max-w-xl text-sm leading-relaxed text-neutral-400">Compartilhe a loja e acompanhe suas recompensas — de cupons especiais a produtos exclusivos.</p></div>
          <Link href="/indicacoes" className="btn min-h-12 !px-6">Ver meus baús <ArrowRight size={17} /></Link>
        </div>
      </section>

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
