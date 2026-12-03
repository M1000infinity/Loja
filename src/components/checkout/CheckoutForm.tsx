"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Banknote,
  Lock,
  MapPin,
  MessageCircle,
  PackageCheck,
  QrCode,
  Truck,
} from "lucide-react";
import { useCart } from "@/context/CartContext";
import { formatBRL, maskPhone } from "@/lib/format";
import {
  validateReservation,
  type DeliveryMethod,
  type PaymentMethod,
  type ReservationInput,
} from "@/lib/validation";
import CouponBox from "@/components/coupon/CouponBox";
import CompleteOrder from "@/components/product/CompleteOrder";
import TrackEvent from "@/components/analytics/TrackEvent";
import { track } from "@/components/analytics/track";
import { discountInfo } from "@/lib/pricing";

type Delivery = {
  cepFormatted: string;
  city: string;
  uf: string;
  feeCents: number;
  days: number;
};

type Form = Omit<ReservationInput, "paymentMethod" | "deliveryMethod"> & {
  deliveryMethod: DeliveryMethod;
  paymentMethod: PaymentMethod;
  changeFor: string;
};

const initial: Form = {
  name: "",
  instagram: "",
  whatsapp: "",
  deliveryMethod: "standard",
  deliveryNote: "",
  neighborhood: "",
  address: "",
  number: "",
  complement: "",
  reference: "",
  paymentMethod: "pix",
  changeFor: "",
};

function Locked({
  label,
  value,
  className = "",
}: {
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <label className={`block text-sm ${className}`}>
      <span className="mb-1 block text-neutral-400">{label}</span>
      <div className="relative">
        <input
          className="input !pr-9"
          value={value}
          readOnly
          tabIndex={-1}
          aria-readonly="true"
        />
        <Lock
          size={14}
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-neutral-600"
        />
      </div>
    </label>
  );
}

export default function CheckoutForm({
  delivery,
  whatsapp,
  automaticPix,
}: {
  delivery: Delivery;
  whatsapp: string | null;
  automaticPix: boolean;
}) {
  const { ready, items, totalCents, clearCart, couponCode } = useCart();
  const router = useRouter();
  const [form, setForm] = useState<Form>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState("");
  const [busy, setBusy] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const [discountCents, setDiscountCents] = useState(0);

  const set = <K extends keyof Form>(k: K, v: Form[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const standard = form.deliveryMethod === "standard";
  // Frete grátis: a loja não cobra entrega no checkout.
  const total = Math.max(0, totalCents - discountCents);
  const totalSavingsCents = items.reduce(
    (sum, i) =>
      sum +
      (discountInfo(i.unitPriceCents, i.compareAtPriceCents)?.savingsCents ?? 0) *
        i.quantity,
    0,
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError("");
    const errs = validateReservation(form);
    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      document
        .querySelector("[data-error='true']")
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/reserva", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          couponCode: discountCents > 0 ? couponCode : null,
          items: items.map((i) => ({
            productId: i.productId,
            variant: i.variant,
            quantity: i.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.errors) setErrors(data.errors);
        throw new Error(data.error || "Erro ao criar reserva.");
      }
      setRedirecting(true);
      clearCart();
      if (data.payment?.automatic && data.payment?.status === "error") {
        // O pedido foi criado, mas a cobrança falhou: a página mostra o
        // fallback manual para não deixar o cliente sem opção.
        setSubmitError(
          "O pedido foi registrado. O Pix automático não respondeu; use o Pix manual na próxima página ou tente novamente.",
        );
      }
      router.push(data.url || `/reserva/${data.reservationId}`);
    } catch (err) {
      setSubmitError((err as Error).message);
      setBusy(false);
    }
  }

  if (!ready) return <div className="min-h-[40vh]" />;

  if (items.length === 0 && !redirecting)
    return (
      <div className="rounded-3xl border border-dashed border-line py-24 text-center">
        <h2 className="text-xl font-bold">Sua reserva está vazia</h2>
        <Link href="/produtos" className="btn mt-6">
          Voltar ao catálogo
        </Link>
      </div>
    );

  const field = (
    k: keyof Form,
    label: string,
    props: React.InputHTMLAttributes<HTMLInputElement> = {},
    className = "",
  ) => (
    <label className={`block text-sm ${className}`} data-error={!!errors[k]}>
      <span className="mb-1 block text-neutral-400">{label}</span>
      <input
        className="input"
        value={form[k] ?? ""}
        onChange={(e) => set(k, e.target.value as Form[typeof k])}
        aria-invalid={!!errors[k]}
        {...props}
      />
      {errors[k] && (
        <span className="mt-1 block text-xs text-red-400">{errors[k]}</span>
      )}
    </label>
  );

  const section =
    "space-y-4 rounded-2xl border border-line bg-surface p-5 sm:p-6";

  return (
    <form
      onSubmit={submit}
      noValidate
      className="grid gap-8 pb-24 lg:grid-cols-[minmax(0,1fr)_380px] lg:pb-0"
    >
      <TrackEvent type="begin_checkout" />
      {automaticPix && (
        <p className="rounded-xl border border-emerald-400/30 bg-emerald-400/5 p-3 text-sm text-emerald-300">
          Pix com confirmação automática: o pagamento é feito na página segura do
          Asaas, sem informar CPF ou dados de pagamento nesta loja.
        </p>
      )}
      <div className="space-y-6">
        <section data-reveal="" className={section}>
          <h2 className="font-display text-lg font-semibold">1. Seus dados</h2>
          {field("name", "Nome *", { autoComplete: "name" })}
          <div className="grid gap-4 sm:grid-cols-2">
            {field("instagram", "Instagram *", {
              placeholder: "@usuario",
              autoCapitalize: "none",
            })}
            <label className="block text-sm" data-error={!!errors.whatsapp}>
              <span className="mb-1 block text-neutral-400">WhatsApp *</span>
              <input
                className="input"
                inputMode="tel"
                placeholder="(54) 99999-9999"
                value={form.whatsapp}
                onChange={(e) => set("whatsapp", maskPhone(e.target.value))}
                aria-invalid={!!errors.whatsapp}
              />
              {errors.whatsapp && (
                <span className="mt-1 block text-xs text-red-400">
                  {errors.whatsapp}
                </span>
              )}
            </label>
          </div>
          <p className="text-xs text-neutral-500">
            Não pedimos CPF nem dados de pagamento nesta etapa.
          </p>
        </section>

        <section data-reveal="" className={section}>
          <h2 className="font-display text-lg font-semibold">2. Entrega</h2>
          <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Forma de entrega">
            {(
              [
                [
                  "standard",
                  "Entrega padrão",
                  `Frete grátis · ${
                    delivery.days
                  } ${delivery.days === 1 ? "dia" : "dias"} · ${delivery.city}/${delivery.uf}`,
                  Truck,
                ],
                [
                  "to_arrange",
                  "Combinar outra forma de entrega",
                  "Você fala com a loja no WhatsApp depois do pagamento.",
                  MessageCircle,
                ],
              ] as const
            ).map(([value, title, desc, Icon]) => (
              <label key={value} className="relative cursor-pointer">
                <input
                  type="radio"
                  name="deliveryMethod"
                  value={value}
                  checked={form.deliveryMethod === value}
                  onChange={() => set("deliveryMethod", value)}
                  className="peer sr-only"
                />
                <div className="flex h-full items-start gap-3 rounded-xl border border-line p-4 transition-all duration-300 peer-checked:border-neon peer-checked:bg-neon/5 peer-focus-visible:ring-2 peer-focus-visible:ring-neon hover:border-neutral-500">
                  <Icon
                    size={22}
                    className={
                      form.deliveryMethod === value
                        ? "text-neon"
                        : "text-neutral-500"
                    }
                  />
                  <div>
                    <p className="font-semibold">{title}</p>
                    <p className="text-xs text-neutral-500">{desc}</p>
                  </div>
                </div>
              </label>
            ))}
          </div>

          {standard ? (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-6">
                <Locked
                  label="CEP"
                  value={delivery.cepFormatted}
                  className="sm:col-span-2"
                />
                <Locked
                  label="Cidade"
                  value={delivery.city}
                  className="sm:col-span-3"
                />
                <Locked label="UF" value={delivery.uf} className="sm:col-span-1" />
              </div>
              <div className="grid gap-4 sm:grid-cols-6">
                {field("neighborhood", "Bairro *", {}, "sm:col-span-3")}
                {field(
                  "address",
                  "Endereço *",
                  { autoComplete: "street-address" },
                  "sm:col-span-3",
                )}
                {field("number", "Número *", {}, "sm:col-span-2")}
                {field("complement", "Complemento", {}, "sm:col-span-4")}
              </div>
              {field("reference", "Ponto de referência *", {
                placeholder: "Ex.: próximo à praça, em frente ao mercado",
              })}
            </div>
          ) : (
            <div className="space-y-3">
              <p className="rounded-xl border border-line bg-background p-4 text-sm leading-relaxed text-neutral-400">
                Você escolhe esta opção se quiser combinar retirada, outro local ou
                horário. Depois de pagar, toque em <strong>“Combinar entrega no
                WhatsApp”</strong> na página da reserva.
              </p>
              <label className="block text-sm" data-error={!!errors.deliveryNote}>
                <span className="mb-1 block text-neutral-400">
                  O que você prefere? (opcional)
                </span>
                <textarea
                  className="input"
                  rows={3}
                  maxLength={500}
                  placeholder="Ex.: retirar na loja; ou entrega no bairro Centro à tarde"
                  value={form.deliveryNote ?? ""}
                  onChange={(e) => set("deliveryNote", e.target.value)}
                  aria-invalid={!!errors.deliveryNote}
                />
                {errors.deliveryNote && (
                  <span className="mt-1 block text-xs text-red-400">
                    {errors.deliveryNote}
                  </span>
                )}
              </label>
              {whatsapp && (
                <a
                  href={`https://wa.me/${whatsapp}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-sm text-[#25d366] hover:underline"
                >
                  <MessageCircle size={16} /> Falar com a loja antes de finalizar
                </a>
              )}
            </div>
          )}
        </section>

        <section data-reveal="" className={section}>
          <h2 className="font-display text-lg font-semibold">3. Pagamento</h2>
          <div
            className="grid gap-3 sm:grid-cols-2"
            role="radiogroup"
            aria-label="Forma de pagamento"
          >
            {(
              [
                [
                  "pix",
                  "Pix",
                  "A chave aparece após confirmar a reserva.",
                  QrCode,
                ],
                [
                  "cash",
                  "Dinheiro",
                  "Pague na entrega.",
                  Banknote,
                ],
              ] as const
            ).map(([value, title, desc, Icon]) => (
              <label key={value} className="relative cursor-pointer">
                <input
                  type="radio"
                  name="payment"
                  value={value}
                  checked={form.paymentMethod === value}
                  onChange={() => set("paymentMethod", value)}
                  className="peer sr-only"
                />
                <div className="flex items-start gap-3 rounded-xl border border-line p-4 transition-all duration-300 peer-checked:border-neon peer-checked:bg-neon/5 peer-focus-visible:ring-2 peer-focus-visible:ring-neon hover:border-neutral-500">
                  <Icon
                    size={22}
                    className={
                      form.paymentMethod === value
                        ? "text-neon"
                        : "text-neutral-500"
                    }
                  />
                  <div>
                    <p className="font-semibold">{title}</p>
                    <p className="text-xs text-neutral-500">{desc}</p>
                  </div>
                </div>
              </label>
            ))}
          </div>
          <p className="text-xs text-neutral-500">
            {form.paymentMethod === "pix"
              ? automaticPix
                ? "Pix com QR Code na página segura do Asaas e confirmação automática."
                : "Pix manual: a loja confirma o recebimento pelo extrato bancário."
              : "Cartão não disponível."}
          </p>

          {form.paymentMethod === "pix" && automaticPix && (
            <p className="rounded-xl border border-line bg-background p-3 text-xs text-neutral-400">
              Você será direcionado ao ambiente seguro do Asaas para pagar com
              QR Code ou copia e cola. Os dados exigidos pelo provedor são
              preenchidos lá, não nesta loja.
            </p>
          )}

          {form.paymentMethod === "cash" && (
            <div className="animate-fade-in">
              {field("changeFor", "Troco para quanto? (opcional)", {
                placeholder: "Ex.: 100,00",
                inputMode: "decimal",
              })}
            </div>
          )}
        </section>

        <CompleteOrder productIds={items.map((i) => i.productId)} />
      </div>

      <aside
        data-reveal=""
        data-delay="0.15"
        className="h-fit space-y-4 rounded-2xl border border-line bg-surface p-6 lg:sticky lg:top-32"
      >
        <h2 className="font-display text-lg font-semibold">Resumo</h2>
        <ul className="space-y-2 text-sm">
          {items.map((i) => (
            <li
              key={`${i.productId}-${i.variant ?? ""}`}
              className="flex justify-between gap-3"
            >
              <span className="text-neutral-300">
                {i.quantity}× {i.name}
                {i.variant && (
                  <span className="text-neutral-500"> ({i.variant})</span>
                )}
              </span>
              <span className="shrink-0 text-right">
                {i.compareAtPriceCents &&
                  i.compareAtPriceCents > i.unitPriceCents && (
                    <span className="mr-1.5 text-[11px] text-neutral-500 line-through">
                      {formatBRL(i.compareAtPriceCents * i.quantity)}
                    </span>
                  )}
                {formatBRL(i.unitPriceCents * i.quantity)}
              </span>
            </li>
          ))}
        </ul>
        <div className="space-y-1.5 border-t border-line pt-3 text-sm">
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
          <div className="flex justify-between pt-2 text-xl font-bold">
            <span>Total</span>
            <span className="text-neon">{formatBRL(total)}</span>
          </div>
        </div>
        <details className="group rounded-lg border border-line bg-background/40 px-3 py-2">
          <summary className="cursor-pointer list-none text-sm text-neutral-400 transition-colors hover:text-neon">
            Tem um cupom de desconto?
          </summary>
          <div className="pt-3">
            <CouponBox compact subtotalCents={totalCents} onDiscount={setDiscountCents} />
          </div>
        </details>
        {submitError && <p className="text-sm text-red-400">{submitError}</p>}
        <button className="btn w-full !py-3.5" disabled={busy}>
          {busy ? "Enviando..." : "Confirmar reserva"}
        </button>
        {whatsapp && (
          <a
            href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(
              [
                "Olá! Quero tirar uma dúvida antes de finalizar meu pedido:",
                ...items.map(
                  (i) =>
                    `• ${i.quantity}× ${i.name}${i.variant ? ` (${i.variant})` : ""}`,
                ),
                `Total: ${formatBRL(total)}`,
              ].join("\n"),
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track("whatsapp_click")}
            className="btn btn-ghost w-full !border-[#25d366]/40 !text-[#25d366]"
          >
            <MessageCircle size={16} /> Tirar dúvida no WhatsApp
          </a>
        )}
        <p className="flex items-start gap-2 text-xs text-neutral-500">
          <PackageCheck size={15} className="mt-0.5 shrink-0" />
          <span>
            {standard
              ? "Frete grátis. A entrega usa o endereço informado."
              : "Frete grátis. Entrega/retirada combinada no WhatsApp após o pagamento."}
          </span>
        </p>
        <p className="flex items-center justify-center gap-1.5 text-[11px] text-neutral-600">
          <MapPin size={12} /> {delivery.city}/{delivery.uf}
        </p>
      </aside>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-background/95 p-3 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-7xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] text-neutral-500">Total com frete grátis</p>
            <p className="text-lg font-bold text-neon">{formatBRL(total)}</p>
          </div>
          <button className="btn shrink-0 !px-5 !py-3" disabled={busy}>
            {busy ? "Enviando..." : "Confirmar"}
          </button>
        </div>
      </div>
    </form>
  );
}
