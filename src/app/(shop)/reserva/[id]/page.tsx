import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { Lock, MessageCircle } from "lucide-react";
import { db } from "@/db";
import { reservationItems, reservations } from "@/db/schema";
import { formatCep, getSettings, whatsappUrl } from "@/lib/config";
import { buildPixCode } from "@/lib/pix";
import QRCode from "qrcode";
import { formatBRL, PAYMENT_LABEL } from "@/lib/format";
import AnimatedText from "@/components/motion/AnimatedText";
import CopyButton from "@/components/checkout/CopyButton";
import ReservationPayment from "@/components/checkout/ReservationPayment";
import ManualPixSection from "@/components/checkout/ManualPixSection";
import { getPaymentForReservation } from "@/lib/payments/service";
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
  searchParams: Promise<{ t?: string }>;
}) {
  const { id } = await params;
  const { t } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const store = await cookies();
  const access = reservationAccessFrom(id, t, store.get(ACCESS_COOKIE)?.value);

  // Sem token válido não se revela nem se a reserva existe.
  if (!access.token) {
    return (
      <div className="mx-auto max-w-lg pb-4 pt-24 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-surface text-neon">
          <Lock size={22} />
        </span>
        <h1 className="mt-6 text-2xl font-bold">Esta reserva é privada</h1>
        <p className="mt-3 text-sm text-neutral-400">
          O link de consulta é pessoal e expira em alguns dias. Use o link completo que foi
          gerado ao finalizar a reserva (ele contém um código de acesso) ou fale com a loja pelo
          WhatsApp.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/" className="btn btn-ghost">
            Voltar ao catálogo
          </Link>
          {getSettings().whatsapp && (
            <a
              href={whatsappUrl(getSettings().whatsapp!, `Olá! Preciso de ajuda com a minha reserva.`)}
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

  const { whatsapp, pixKey } = getSettings();
  const automaticPayment = r.paymentMethod === "pix" ? await getPaymentForReservation(id) : null;
  const autoPaymentFailed = automaticPayment?.status === "failed";
  const code = r.id.slice(0, 8).toUpperCase();
  const isPix = r.paymentMethod === "pix";

  const addressLine = `${r.address}, ${r.number}${r.complement ? ` (${r.complement})` : ""} - ${r.neighborhood}, ${r.city}/${r.uf} - CEP ${formatCep(r.cep ?? "")}`;

  const message = [
    `Olá! Acabei de fazer a reserva *#${code}*.`,
    "",
    ...items.map(
      (i) =>
        `• ${i.quantity}x ${i.productName ?? "Produto"}${i.variant ? ` (${i.variant})` : ""} — ${formatBRL(i.unitPriceCents * i.quantity)}`,
    ),
    "",
    `Total: ${formatBRL(r.totalCents)}`,
    `Pagamento: ${PAYMENT_LABEL[r.paymentMethod]}${
      !isPix && r.changeForCents ? ` (troco para ${formatBRL(r.changeForCents)})` : ""
    }`,
    `Entrega: ${addressLine}`,
    `Referência: ${r.referencePoint}`,
    `Instagram: ${r.buyerInstagram}`,
  ].join("\n");

  let pixCode: string | null = null;
  let pixQrDataUrl: string | null = null;
  if (isPix && pixKey) {
    pixCode = buildPixCode({
      key: pixKey,
      merchantName: getSettings().storeName,
      merchantCity: getSettings().delivery.city,
      amountCents: r.totalCents,
      txid: r.id.replace(/-/g, "").slice(0, 25),
    });
    try {
      pixQrDataUrl = await QRCode.toDataURL(pixCode, {
        width: 220,
        margin: 1,
        color: { dark: "#000000", light: "#ffffff" },
      });
    } catch {
      pixQrDataUrl = null;
    }
  }

  const card = "rounded-2xl border border-line bg-surface p-6";

  return (
    <div className="mx-auto max-w-2xl pb-4 pt-14 text-center">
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

      <AnimatedText as="h1" text="Reserva registrada" className="mt-5 text-3xl font-bold sm:text-4xl" delay={0.2} />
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
                  {i.variant && <span className="text-neutral-500"> ({i.variant})</span>}
                </span>
                <span>{formatBRL(i.unitPriceCents * i.quantity)}</span>
              </li>
            ))}
          </ul>
          {(r.shippingCents ?? 0) > 0 && (
            <div className="mt-3 flex justify-between border-t border-line pt-3">
              <span className="text-neutral-400">Frete</span>
              <span>{formatBRL(r.shippingCents ?? 0)}</span>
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
            <div className="flex justify-between gap-4"><dt className="text-neutral-400">Instagram</dt><dd>{r.buyerInstagram}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-neutral-400">WhatsApp</dt><dd>{r.buyerWhatsapp}</dd></div>
            <div className="flex justify-between gap-4"><dt className="shrink-0 text-neutral-400">Endereço</dt><dd className="text-right">{addressLine}</dd></div>
            <div className="flex justify-between gap-4"><dt className="shrink-0 text-neutral-400">Referência</dt><dd className="text-right">{r.referencePoint}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-neutral-400">Status</dt><dd className="text-right">{r.status === "confirmed" ? "Confirmada" : r.status === "cancelled" ? "Cancelada" : "Pendente"}</dd></div>
          </dl>
        </section>

        <section data-reveal="" className={card}>
          {isPix && automaticPayment && (
            <ReservationPayment
              reservationId={r.id}
              initial={{
                automatic: true,
                status: automaticPayment.status,
                providerStatus: automaticPayment.providerStatus,
                qrPayload: automaticPayment.qrPayload,
                qrImageBase64: automaticPayment.qrImageBase64,
                amountCents: automaticPayment.amountCents ?? r.totalCents,
                expiresAt: automaticPayment.expiresAt?.toISOString() ?? null,
                paidAt: automaticPayment.paidAt?.toISOString() ?? null,
                error: automaticPayment.error,
              }}
            />
          )}
          {autoPaymentFailed && (
            <p className="mt-3 rounded-xl border border-amber-400/30 bg-amber-400/5 p-3 text-xs text-amber-200">
              Não conseguimos gerar o Pix automático desta reserva agora. Use o Pix manual
              abaixo e envie o comprovante pelo WhatsApp — sua reserva já está registrada.
            </p>
          )}
          {!isPix && (
            <h2 className="mb-3 mt-6 font-display font-semibold">Pagamento · {PAYMENT_LABEL[r.paymentMethod]}</h2>
          )}
          {isPix ? (
            <ManualPixSection available={!!pixKey && automaticPayment?.status !== "paid"} autoVisible={!automaticPayment}>
            {pixKey ? (
              <div className="space-y-4">
                <p className="text-neutral-400">
                  Escaneie o QR Code abaixo (ou copie o código) e pague o valor exato.
                  Depois envie o comprovante pelo WhatsApp.
                </p>

                {pixQrDataUrl && (
                  <div className="flex flex-col items-center gap-2">
                    <div className="rounded-2xl border border-line bg-white p-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={pixQrDataUrl} alt="QR Code Pix" width={200} height={200} />
                    </div>
                    <p className="text-xs text-neutral-500">
                      Aponte a câmera do app do seu banco para o QR Code.
                    </p>
                  </div>
                )}

                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
                    Chave Pix
                  </p>
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-background p-3">
                    <code className="min-w-0 break-all text-neon">{pixKey}</code>
                    <CopyButton text={pixKey} label="Copiar chave" />
                  </div>
                </div>

                {pixCode && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
                      Pix copia e cola
                    </p>
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-background p-3">
                      <code className="min-w-0 break-all text-xs text-neutral-300">
                        {pixCode}
                      </code>
                      <CopyButton text={pixCode} label="Copiar código" />
                    </div>
                  </div>
                )}

                <p className="text-xs text-neutral-500">
                  {automaticPayment
                    ? "Use este código só se o Pix automático acima não funcionar. Um pagamento feito pelo QR automático já é reconhecido sozinho."
                    : "O site não confirma o pagamento automaticamente. A confirmação é feita pela loja."}
                </p>
              </div>
            ) : (
              <p className="text-neutral-400">
                A chave Pix será enviada pelo WhatsApp após o contato.
              </p>
            )}
            </ManualPixSection>
          ) : (
            <p className="text-neutral-400">
              Pagamento em dinheiro na entrega
              {r.changeForCents ? ` — troco para ${formatBRL(r.changeForCents)}.` : "."}
            </p>
          )}
        </section>
      </div>

      <div data-reveal="" className="mt-8 flex flex-wrap items-center justify-center gap-3">
        {whatsapp && (
          <a
            href={whatsappUrl(whatsapp, message)}
            target="_blank"
            rel="noopener noreferrer"
            className="btn !bg-[#25d366] !px-6 !py-3.5 !text-white"
          >
            <MessageCircle size={18} /> Enviar pelo WhatsApp
          </a>
        )}
        <Link href="/" className="btn btn-ghost !px-6 !py-3.5">
          Voltar ao catálogo
        </Link>
      </div>
    </div>
  );
}
