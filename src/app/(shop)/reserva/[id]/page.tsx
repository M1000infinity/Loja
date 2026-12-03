import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { eq, inArray } from "drizzle-orm";
import { Lock, MessageCircle } from "lucide-react";
import { db } from "@/db";
import { products, reservationItems, reservations } from "@/db/schema";
import { getSettings, whatsappUrl } from "@/lib/config";
import { formatBRL, PAYMENT_LABEL } from "@/lib/format";
import AnimatedText from "@/components/motion/AnimatedText";
import CopyButton from "@/components/checkout/CopyButton";
import AutoRefresh from "@/components/checkout/AutoRefresh";
import { ACCESS_COOKIE, reservationAccessFrom } from "@/lib/reservation";

export const metadata: Metadata = {
  title: "Reserva",
  robots: { index: false, follow: false, nocache: true },
};

export const dynamic = "force-dynamic";

export default async function ReservationConfirmation({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ t?: string; erro?: string }>;
}) {
  const { id } = await params;
  const { t, erro } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const store = await cookies();
  const access = reservationAccessFrom(id, t, store.get(ACCESS_COOKIE)?.value);

  if (!access.token) {
    return (
      <div className="mx-auto max-w-lg pb-4 pt-24 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-surface text-neon">
          <Lock size={22} />
        </span>
        <h1 className="mt-6 text-2xl font-bold">Esta reserva é privada</h1>
        <p className="mt-3 text-sm text-neutral-400">
          Use o link completo gerado ao finalizar a reserva ou fale com a loja pelo
          WhatsApp.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/" className="btn btn-ghost">
            Voltar ao catálogo
          </Link>
          {getSettings().whatsapp && (
            <a
              href={whatsappUrl(
                getSettings().whatsapp!,
                "Olá! Preciso de ajuda com a minha reserva.",
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="btn !bg-[#25d366] !text-white"
            >
              <MessageCircle size={16} /> Falar no WhatsApp
            </a>
          )}
        </div>
      </div>
    );
  }

  const [r] = await db.select().from(reservations).where(eq(reservations.id, id)).limit(1);
  if (!r) notFound();

  const items = await db
    .select()
    .from(reservationItems)
    .where(eq(reservationItems.reservationId, id));

  const productIds = [...new Set(items.map((i) => i.productId).filter((v): v is string => !!v))];
  const productRows = productIds.length
    ? await db
        .select({ id: products.id, slug: products.slug, name: products.name })
        .from(products)
        .where(inArray(products.id, productIds))
    : [];
  const productSlug = new Map(productRows.map((p) => [p.id, p.slug]));

  const { whatsapp } = getSettings();
  const code = r.id.slice(0, 8).toUpperCase();
  const isPix = r.paymentMethod === "pix";
  const checkoutUrl = r.asaasCheckoutUrl;
  const automaticPix = r.paymentProvider === "asaas" && !!checkoutUrl;
  const paid = r.paymentStatus === "paid";
  const paidAfterCancel = r.paymentStatus === "paid_after_cancel";
  const checkoutUnavailable = r.paymentStatus === "cancelled" || r.paymentStatus === "expired";
  const standard = r.deliveryMethod !== "to_arrange";
  const addressLine = [
    r.address,
    r.number,
    r.complement,
    r.neighborhood,
    r.city && r.uf ? `${r.city}/${r.uf}` : null,
  ]
    .filter(Boolean)
    .join(", ");

  const message = [
    `Olá! Acabei de fazer a reserva *#${code}*.`,
    "",
    ...items.map(
      (i) =>
        `• ${i.quantity}x ${i.productName ?? "Produto"}${
          i.variant ? ` (${i.variant})` : ""
        } — ${formatBRL(i.unitPriceCents * i.quantity)}`,
    ),
    "",
    (r.discountCents ?? 0) > 0
      ? `Desconto${r.couponCode ? ` (${r.couponCode})` : ""}: −${formatBRL(
          r.discountCents ?? 0,
        )}`
      : "",
    `Total: ${formatBRL(r.totalCents)}`,
    `Pagamento: ${PAYMENT_LABEL[r.paymentMethod]}${
      !isPix && r.changeForCents
        ? ` (troco para ${formatBRL(r.changeForCents)})`
        : ""
    }`,
    standard
      ? `Entrega padrão: ${addressLine} (frete grátis)`
      : "Entrega/retirada: combinar pelo WhatsApp após o pagamento",
    r.deliveryNote ? `Preferência: ${r.deliveryNote}` : "",
    `Instagram: ${r.buyerInstagram}`,
  ]
    .filter(Boolean)
    .join("\n");

  const card = "rounded-2xl border border-line bg-surface p-6";

  return (
    <div className="mx-auto max-w-2xl pb-4 pt-14 text-center">
      <AutoRefresh
        enabled={
          isPix &&
          r.paymentProvider === "asaas" &&
          r.paymentStatus !== "paid" &&
          r.status === "pending"
        }
      />
      <svg
        viewBox="0 0 64 64"
        className="check-ring mx-auto h-20 w-20 text-neon"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="32" cy="32" r="29" opacity="0.35" />
        <path className="check-draw" d="M19 33l9 9 17-19" />
      </svg>

      <AnimatedText
        as="h1"
        text="Reserva registrada"
        className="mt-5 text-3xl font-bold sm:text-4xl"
        delay={0.2}
      />
      <p data-reveal="fade" data-delay="0.5" className="mt-2 text-sm text-neutral-400">
        Nº <span className="font-mono text-neutral-200">{code}</span>
      </p>
      <p className="mt-3 text-xs text-neutral-500">
        Guarde o link desta página: ele é o acesso à sua reserva. Não compartilhe.
      </p>

      <div className="mt-10 space-y-4 text-left text-sm">
        <section data-reveal="" className={card}>
          <h2 className="mb-3 font-display font-semibold">Itens</h2>
          <ul className="space-y-2">
            {items.map((i) => (
              <li key={i.id} className="flex justify-between gap-3">
                <span>
                  {i.quantity}× {i.productName ?? "Produto"}
                  {i.variant && (
                    <span className="text-neutral-500"> ({i.variant})</span>
                  )}
                </span>
                <span>{formatBRL(i.unitPriceCents * i.quantity)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex justify-between border-t border-line pt-3">
            <span className="text-neutral-400">Frete</span>
            <span className="text-emerald-400">Grátis</span>
          </div>
          {(r.discountCents ?? 0) > 0 && (
            <div className="mt-2 flex justify-between text-emerald-400">
              <span>
                Desconto{r.couponCode ? ` (${r.couponCode})` : ""}
              </span>
              <span>−{formatBRL(r.discountCents ?? 0)}</span>
            </div>
          )}
          <div className="mt-3 flex justify-between border-t border-line pt-3 text-lg font-bold">
            <span>Total</span>
            <span className="text-neon">{formatBRL(r.totalCents)}</span>
          </div>
        </section>

        <section data-reveal="" className={card}>
          <h2 className="mb-3 font-display font-semibold">Contato e entrega</h2>
          <dl className="space-y-2">
            <div className="flex justify-between gap-4">
              <dt className="text-neutral-400">Instagram</dt>
              <dd>{r.buyerInstagram}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-neutral-400">WhatsApp</dt>
              <dd>{r.buyerWhatsapp}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="shrink-0 text-neutral-400">Entrega</dt>
              <dd className="text-right">
                {standard ? "Entrega padrão" : "Combinar pelo WhatsApp"}
              </dd>
            </div>
            {standard ? (
              <>
                <div className="flex justify-between gap-4">
                  <dt className="shrink-0 text-neutral-400">Endereço</dt>
                  <dd className="text-right">{addressLine || "—"}</dd>
                </div>
                {r.cep && (
                  <div className="flex justify-between gap-4">
                    <dt className="shrink-0 text-neutral-400">CEP</dt>
                    <dd className="text-right">
                      {r.cep.length === 8
                        ? `${r.cep.slice(0, 5)}-${r.cep.slice(5)}`
                        : r.cep}
                    </dd>
                  </div>
                )}
                {r.referencePoint && (
                  <div className="flex justify-between gap-4">
                    <dt className="shrink-0 text-neutral-400">Referência</dt>
                    <dd className="text-right">{r.referencePoint}</dd>
                  </div>
                )}
              </>
            ) : (
              r.deliveryNote && (
                <div className="flex justify-between gap-4">
                  <dt className="shrink-0 text-neutral-400">Preferência</dt>
                  <dd className="text-right">{r.deliveryNote}</dd>
                </div>
              )
            )}
            <div className="flex justify-between gap-4">
              <dt className="text-neutral-400">Status</dt>
              <dd className="text-right">
                {r.status === "confirmed"
                  ? "Confirmada"
                  : r.status === "cancelled"
                    ? "Cancelada"
                    : "Pendente"}
              </dd>
            </div>
          </dl>
        </section>

        <section data-reveal="" className={card}>
          {isPix ? (
            <div className="space-y-4">
              <h2 className="font-display font-semibold">Pagamento · Pix</h2>
              {paidAfterCancel ? (
                <p className="rounded-xl border border-red-400/30 bg-red-400/5 p-3 text-sm text-red-300">
                  Identificamos um pagamento depois do cancelamento desta reserva.
                  Fale com a loja pelo WhatsApp para resolver.
                </p>
              ) : paid || r.status === "confirmed" ? (
                <p className="rounded-xl border border-emerald-400/30 bg-emerald-400/5 p-3 text-sm text-emerald-300">
                  Pagamento confirmado automaticamente. Você já pode combinar os
                  detalhes da entrega.
                </p>
              ) : checkoutUnavailable ? (
                <p className="rounded-xl border border-amber-400/30 bg-amber-400/5 p-3 text-sm text-amber-200">
                  O prazo desta página de pagamento terminou ou ela foi cancelada.
                  Fale com a loja para gerar uma nova cobrança.
                </p>
              ) : automaticPix && checkoutUrl ? (
                <>
                  <p className="text-neutral-400">
                    Pague no ambiente seguro do Asaas com QR Code ou copia e
                    cola. A confirmação é automática.
                  </p>
                  <a
                    href={checkoutUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn w-full justify-center"
                  >
                    Pagar Pix com segurança
                  </a>
                  <p className="text-xs text-neutral-500">
                    Os dados exigidos para o pagamento são informados direto na
                    página do Asaas.
                  </p>
                </>
              ) : r.paymentProvider === "asaas" || erro === "checkout" ? (
                <>
                  <p className="text-neutral-400">
                    O pagamento online ainda não foi gerado. Tente novamente ou
                    fale com a loja pelo WhatsApp.
                  </p>
                  <form
                    method="post"
                    action={`/api/reserva/${r.id}/checkout?t=${encodeURIComponent(
                      t ?? "",
                    )}`}
                  >
                    <button type="submit" className="btn w-full justify-center">
                      Tentar gerar pagamento novamente
                    </button>
                  </form>
                  {whatsapp && (
                    <a
                      href={whatsappUrl(
                        whatsapp,
                        `Olá! A reserva *#${code}* não abriu o pagamento automático. Pode me ajudar?`,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn !bg-[#25d366] !text-white"
                    >
                      <MessageCircle size={16} /> Falar no WhatsApp
                    </a>
                  )}
                </>
              ) : (
                <>
                  <p className="text-neutral-400">
                    Fale com a loja pelo WhatsApp para receber os dados de
                    pagamento. Nenhuma chave Pix é exibida nesta página.
                  </p>
                  {whatsapp && (
                    <a
                      href={whatsappUrl(
                        whatsapp,
                        `Olá! Quero pagar a reserva *#${code}* via Pix.`,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn !bg-[#25d366] !text-white"
                    >
                      <MessageCircle size={16} /> Falar no WhatsApp
                    </a>
                  )}
                </>
              )}
            </div>
          ) : (
            <>
              <h2 className="mb-3 font-display font-semibold">
                Pagamento · {PAYMENT_LABEL[r.paymentMethod]}
              </h2>
              <p className="text-neutral-400">
                Pagamento em dinheiro combinado com a loja
                {r.changeForCents
                  ? ` — troco para ${formatBRL(r.changeForCents)}.`
                  : "."}
              </p>
            </>
          )}
        </section>
      </div>

      {r.status === "confirmed" && productRows.length > 0 && (
        <section className="mt-8 rounded-2xl border border-line bg-surface p-5 text-left">
          <h2 className="font-display font-semibold">Gostou da compra?</h2>
          <p className="mt-1 text-sm text-neutral-400">
            Sua avaliação ajuda outras pessoas a escolher. Ela passa por moderação
            antes de aparecer na loja.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {productRows.map((p) => (
              <Link
                key={p.id}
                href={`/produto/${p.slug}#avaliacoes`}
                className="btn btn-ghost !px-3 !py-2 text-xs"
              >
                Avaliar {p.name}
              </Link>
            ))}
          </div>
        </section>
      )}

      {!standard && (
        <div className="mt-8 rounded-2xl border border-[#25d366]/40 bg-[#25d366]/5 p-5 text-left">
          <h2 className="font-display font-semibold text-[#25d366]">
            Combinar entrega depois do pagamento
          </h2>
          <p className="mt-1 text-sm text-neutral-400">
            Assim que pagar, toque no botão abaixo para falar direto com a loja no
            WhatsApp e combinar retirada, local ou horário.
          </p>
          {whatsapp && (
            <a
              href={whatsappUrl(
                whatsapp,
                `Olá! Fiz o pagamento da reserva *#${code}* e quero combinar a entrega/retirada.`,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="btn mt-4 !bg-[#25d366] !px-6 !py-3.5 !text-white"
            >
              <MessageCircle size={18} /> Combinar entrega no WhatsApp
            </a>
          )}
        </div>
      )}

      <div
        data-reveal=""
        className="mt-8 flex flex-wrap items-center justify-center gap-3"
      >
        {whatsapp && (
          <a
            href={whatsappUrl(whatsapp, message)}
            target="_blank"
            rel="noopener noreferrer"
            className="btn !bg-[#25d366] !px-6 !py-3.5 !text-white"
          >
            <MessageCircle size={18} /> Enviar reserva pelo WhatsApp
          </a>
        )}
        <Link href="/" className="btn btn-ghost !px-6 !py-3.5">
          Voltar ao catálogo
        </Link>
      </div>
    </div>
  );
}
