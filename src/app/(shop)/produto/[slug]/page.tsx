import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { MapPin, QrCode, Truck } from "lucide-react";
import { db } from "@/db";
import { categories, products } from "@/db/schema";
import { getSettings, whatsappUrl } from "@/lib/config";
import { formatBRL, formatDate, parseLines, parseVariants } from "@/lib/format";
import { canPurchase, stockBadge, stockLabel, stockQuantity } from "@/lib/stock";
import { listApprovedComments } from "@/lib/comments";
import { recommendationsForProduct } from "@/lib/recommendations";
import { ratingLabel } from "@/lib/reviews";
import Stars from "@/components/reviews/Stars";
import TrackEvent from "@/components/analytics/TrackEvent";
import PriceTag from "@/components/pricing/PriceTag";
import DiscountBadge from "@/components/pricing/DiscountBadge";
import Breadcrumb from "@/components/ui/Breadcrumb";
import SectionHeader from "@/components/ui/SectionHeader";
import AnimatedText from "@/components/motion/AnimatedText";
import ProductCard from "@/components/ProductCard";
import Gallery from "@/components/product/Gallery";
import BuyBox from "@/components/product/BuyBox";
import ProductTabs from "@/components/product/ProductTabs";
import ProductVideo from "@/components/product/ProductVideo";
import ProductComments from "@/components/product/ProductComments";

type Params = Promise<{ slug: string }>;

async function getProduct(slug: string) {
  const [row] = await db
    .select({ p: products, categoryName: categories.name, categorySlug: categories.slug })
    .from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(and(eq(products.slug, slug), eq(products.isActive, true)))
    .limit(1);
  return row;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const row = await getProduct((await params).slug);
  return { title: row?.p.name ?? "Produto" };
}

const BADGE: Record<string, string> = {
  available: "border-neon/40 bg-neon/10 text-neon",
  preorder: "border-amber-400/40 bg-amber-400/10 text-amber-300",
  sold_out: "border-neutral-600 bg-neutral-800 text-neutral-300",
};

export default async function ProductPage({ params }: { params: Params }) {
  const { slug } = await params;
  const row = await getProduct(slug);
  if (!row) notFound();
  const { p } = row;
  const { whatsapp, delivery } = getSettings();

  const [related, comments] = await Promise.all([
    recommendationsForProduct(p.id, p.categoryId, 4),
    listApprovedComments(p.id),
  ]);
  const status = stockBadge(p);
  const rating = p.ratingAverage / 100;
  const ratingCount = p.ratingCount;
  const images = [p.imageUrl, ...parseLines(p.gallery)].filter(
    (x): x is string => !!x,
  );
  const specs = parseLines(p.specs);
  const descLines = parseLines(p.description);

  const tabs = [
    {
      id: "desc",
      label: "Descrição",
      content: descLines.length ? (
        <div className="space-y-3">
          {descLines.map((l, i) => (
            <p key={i}>{l}</p>
          ))}
        </div>
      ) : (
        <p className="text-neutral-500">Sem descrição.</p>
      ),
    },
    {
      id: "specs",
      label: "Especificações",
      content: specs.length ? (
        <ul className="grid gap-2 sm:grid-cols-2">
          {specs.map((s, i) => (
            <li key={i} className="flex gap-2">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-neon" />
              {s}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-neutral-500">Sem especificações.</p>
      ),
    },
    {
      id: "delivery",
      label: "Entrega e pagamento",
      content: (
        <ul className="space-y-2">
          <li>Escolha a entrega padrão ou combine outra forma pelo WhatsApp.</li>
          <li>Você não precisa informar CPF no site.</li>
          <li>Pagamento por Pix ou dinheiro. Cartão não disponível.</li>
        </ul>
      ),
    },
    {
      id: "comments",
      label: `Comentários${comments.length > 0 ? ` (${comments.length})` : ""}`,
      content: (
        <ProductComments
          productId={p.id}
          comments={comments.map((c) => ({
            id: c.id,
            authorName: c.authorName,
            content: c.content,
            rating: c.rating,
            createdAt: (c.createdAt ?? new Date()).toISOString(),
          }))}
          average={rating}
          count={ratingCount}
        />
      ),
    },
  ];

  return (
    <div className="pb-4">
      <TrackEvent type="view_item" productId={p.id} />
      <Breadcrumb
        items={[
          { label: "Início", href: "/" },
          ...(row.categoryName
            ? [{ label: row.categoryName, href: `/categoria/${row.categorySlug}` }]
            : [{ label: "Produtos", href: "/produtos" }]),
          { label: p.name },
        ]}
      />

      <div className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-14">
        <div className="space-y-6">
          <div className="relative">
            <Gallery images={images} name={p.name} />
            <DiscountBadge
              priceCents={p.priceCents}
              compareAtCents={p.compareAtPriceCents}
            />
          </div>
          {p.videoUrl && <ProductVideo src={p.videoUrl} name={p.name} />}
        </div>

        <div className="lg:sticky lg:top-32 lg:self-start">
          <div data-reveal="fade" className="flex flex-wrap items-center gap-3">
            {row.categoryName && (
              <Link
                href={`/categoria/${row.categorySlug}`}
                className="text-xs font-semibold uppercase tracking-[0.2em] text-neutral-500 transition-colors hover:text-neon"
              >
                {row.categoryName}
              </Link>
            )}
            <span className={`rounded-full border px-3 py-0.5 text-xs font-medium ${BADGE[status]}`}>
              {stockLabel(p)}
            </span>
          </div>

          <AnimatedText
            as="h1"
            text={p.name}
            delay={0.1}
            className="mt-3 text-3xl font-bold leading-tight sm:text-4xl"
          />

          {ratingCount > 0 && (
            <a
              href="#avaliacoes"
              data-reveal=""
              data-delay="0.25"
              className="mt-3 inline-flex items-center gap-2"
            >
              <Stars value={rating} size={16} />
              <span className="text-sm text-neutral-400">
                {ratingLabel(p.ratingAverage)} · {ratingCount}{" "}
                {ratingCount === 1 ? "avaliação" : "avaliações"}
              </span>
            </a>
          )}

          <div data-reveal="" data-delay="0.35" className="mt-5">
            <PriceTag
              priceCents={p.priceCents}
              compareAtCents={p.compareAtPriceCents}
              size="lg"
              showSavings
            />
            <p className="mt-1 text-sm text-neutral-500">
              {status === "preorder" && p.expectedDate
                ? `Previsto para ${formatDate(p.expectedDate)} · Pix ou dinheiro`
                : "à vista no Pix ou dinheiro · frete grátis"}
            </p>
          </div>

          {descLines[0] && (
            <p data-reveal="" data-delay="0.45" className="mt-5 line-clamp-3 text-neutral-400">
              {descLines[0]}
            </p>
          )}

          <div data-reveal="" data-delay="0.55">
            <BuyBox
              product={{
                id: p.id,
                slug: p.slug,
                name: p.name,
                imageUrl: p.imageUrl,
                priceCents: p.priceCents,
                compareAtPriceCents: p.compareAtPriceCents,
                stockStatus: p.stockStatus ?? "available",
                stockQuantity: p.stockQuantity,
                expectedDate: p.expectedDate,
              }}
              variants={parseVariants(p.variant)}
              whatsappHref={
                whatsapp
                  ? whatsappUrl(whatsapp, `Olá! Tenho uma dúvida sobre: ${p.name}`)
                  : null
              }
            />
          </div>

          <div data-reveal="" data-delay="0.65" className="mt-7 grid gap-3 sm:grid-cols-2">
            <div className="flex gap-3 rounded-2xl border border-line bg-surface p-4">
              <Truck size={20} className="mt-0.5 shrink-0 text-neon" />
              <div>
                <p className="text-sm font-semibold">Frete grátis</p>
                <p className="text-xs text-neutral-500">
                  {stockQuantity(p)} {stockQuantity(p) === 1 ? "unidade disponível" : "unidades disponíveis"}
                  {canPurchase(p) ? "" : " · esgotado"}
                </p>
              </div>
            </div>
            <div className="flex gap-3 rounded-2xl border border-line bg-surface p-4">
              <QrCode size={20} className="mt-0.5 shrink-0 text-neon" />
              <div>
                <p className="text-sm font-semibold">Pix ou dinheiro</p>
                <p className="text-xs text-neutral-500">Cartão não disponível</p>
              </div>
            </div>
            <div className="flex gap-3 rounded-2xl border border-line bg-surface p-4 sm:col-span-2">
              <MapPin size={20} className="mt-0.5 shrink-0 text-neon" />
              <p className="text-xs text-neutral-400">
                Escolha a <b className="text-white">entrega padrão</b> ou combine
                outra forma de entrega/retirada com a loja pelo WhatsApp. Não pedimos
                CPF no site.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-16" id="avaliacoes">
        <ProductTabs tabs={tabs} />
      </div>

      {related.length > 0 && (
        <section className="pt-20">
          <SectionHeader
            eyebrow="Para acompanhar"
            title="Complete seu pedido"
            href="/produtos"
            linkLabel="Ver mais"
          />
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {related.map((r) => (
              <ProductCard key={r.id} product={r} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
