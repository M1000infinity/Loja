"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Banknote, Lock, QrCode } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { formatBRL, maskPhone } from "@/lib/format";
import { maskDocument } from "@/lib/cpf";
import {
  validateReservation,
  type PaymentMethod,
  type ReservationInput,
} from "@/lib/validation";

type Delivery = {
  cepFormatted: string;
  city: string;
  uf: string;
  feeCents: number;
  days: number;
};

type Form = Omit<ReservationInput, "paymentMethod"> & {
  paymentMethod: PaymentMethod;
  complement: string;
  changeFor: string;
  document: string;
};

const initial: Form = {
  name: "",
  instagram: "",
  whatsapp: "",
  document: "",
  neighborhood: "",
  address: "",
  number: "",
  complement: "",
  reference: "",
  paymentMethod: "pix",
  changeFor: "",
};

function Locked({ label, value, className = "" }: { label: string; value: string; className?: string }) {
  return (
    <label className={`block text-sm ${className}`}>
      <span className="mb-1 block text-neutral-400">{label}</span>
      <div className="relative">
        <input className="input !pr-9" value={value} readOnly tabIndex={-1} aria-readonly="true" />
        <Lock size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-neutral-600" />
      </div>
    </label>
  );
}

export default function CheckoutForm({
  delivery,
  pixAutomatic = false,
}: {
  delivery: Delivery;
  /** Pix dinâmico com confirmação automática (CPF obrigatório). */
  pixAutomatic?: boolean;
}) {
  const { ready, items, totalCents, clearCart } = useCart();
  const router = useRouter();
  const [form, setForm] = useState<Form>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState("");
  const [busy, setBusy] = useState(false);
  const [redirecting, setRedirecting] = useState(false);

  const set = <K extends keyof Form>(k: K, v: Form[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const fee = delivery.feeCents;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError("");
    const errs = validateReservation(form, {
      requireDocument: pixAutomatic && form.paymentMethod === "pix",
    });
    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      document.querySelector("[data-error='true']")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/reserva", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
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
      // URL com token de acesso (a reserva não abre só com o UUID).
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
        value={form[k]}
        onChange={(e) => set(k, e.target.value as Form[typeof k])}
        aria-invalid={!!errors[k]}
        {...props}
      />
      {errors[k] && <span className="mt-1 block text-xs text-red-400">{errors[k]}</span>}
    </label>
  );

  const section = "space-y-4 rounded-2xl border border-line bg-surface p-5 sm:p-6";

  return (
    <form onSubmit={submit} noValidate className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="space-y-6">
        <section data-reveal="" className={section}>
          <h2 className="font-display text-lg font-semibold">1. Seus dados</h2>
          {field("name", "Nome *", { autoComplete: "name" })}
          <div className="grid gap-4 sm:grid-cols-2">
            {field("instagram", "Instagram *", { placeholder: "@usuario", autoCapitalize: "none" })}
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
              {errors.whatsapp && <span className="mt-1 block text-xs text-red-400">{errors.whatsapp}</span>}
            </label>
          </div>
          <label className="block text-sm" data-error={!!errors.document}>
            <span className="mb-1 block text-neutral-400">
              CPF {pixAutomatic ? "*" : "(opcional)"}
            </span>
            <input
              className="input"
              inputMode="numeric"
              autoComplete="off"
              placeholder="000.000.000-00"
              value={form.document}
              onChange={(e) => set("document", maskDocument(e.target.value))}
              aria-invalid={!!errors.document}
            />
            <span className="mt-1 block text-xs text-neutral-500">
              {pixAutomatic
                ? "Usado apenas para identificar o Pix da sua reserva. Não aparece no site."
                : "Se informado, o Pix já sai com o valor e a sua identificação."}
            </span>
            {errors.document && <span className="mt-1 block text-xs text-red-400">{errors.document}</span>}
          </label>
        </section>

        <section data-reveal="" className={section}>
          <h2 className="font-display text-lg font-semibold">2. Entrega</h2>
          <div className="grid gap-4 sm:grid-cols-6">
            <Locked label="CEP" value={delivery.cepFormatted} className="sm:col-span-2" />
            <Locked label="Cidade" value={delivery.city} className="sm:col-span-3" />
            <Locked label="UF" value={delivery.uf} className="sm:col-span-1" />
          </div>
          <p className="text-xs text-neutral-500">
            Entregamos somente neste CEP. Não há retirada no local.
          </p>
          <div className="grid gap-4 sm:grid-cols-6">
            {field("neighborhood", "Bairro *", {}, "sm:col-span-3")}
            {field("address", "Endereço *", { autoComplete: "street-address" }, "sm:col-span-3")}
            {field("number", "Número *", {}, "sm:col-span-2")}
            {field("complement", "Complemento", {}, "sm:col-span-4")}
          </div>
          {field("reference", "Ponto de referência *", {
            placeholder: "Ex.: próximo à praça, em frente ao mercado",
          })}
        </section>

        <section data-reveal="" className={section}>
          <h2 className="font-display text-lg font-semibold">3. Pagamento</h2>
          <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Forma de pagamento">
            {(
              [
                ["pix", "Pix", "A chave é exibida após confirmar.", QrCode],
                ["cash", "Dinheiro", "Pague na entrega.", Banknote],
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
                  <Icon size={22} className={form.paymentMethod === value ? "text-neon" : "text-neutral-500"} />
                  <div>
                    <p className="font-semibold">{title}</p>
                    <p className="text-xs text-neutral-500">{desc}</p>
                  </div>
                </div>
              </label>
            ))}
          </div>
          <p className="text-xs text-neutral-500">Cartão não disponível.</p>

          {form.paymentMethod === "cash" && (
            <div className="animate-fade-in">
              {field("changeFor", "Troco para quanto? (opcional)", {
                placeholder: "Ex.: 100,00",
                inputMode: "decimal",
              })}
            </div>
          )}
        </section>
      </div>

      <aside
        data-reveal=""
        data-delay="0.15"
        className="h-fit space-y-4 rounded-2xl border border-line bg-surface p-6 lg:sticky lg:top-32"
      >
        <h2 className="font-display text-lg font-semibold">Resumo</h2>
        <ul className="space-y-2 text-sm">
          {items.map((i) => (
            <li key={`${i.productId}-${i.variant ?? ""}`} className="flex justify-between gap-3">
              <span className="text-neutral-300">
                {i.quantity}× {i.name}
                {i.variant && <span className="text-neutral-500"> ({i.variant})</span>}
              </span>
              <span className="shrink-0">{formatBRL(i.unitPriceCents * i.quantity)}</span>
            </li>
          ))}
        </ul>
        <div className="space-y-1.5 border-t border-line pt-3 text-sm">
          <div className="flex justify-between">
            <span className="text-neutral-400">Subtotal</span>
            <span>{formatBRL(totalCents)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-400">Frete</span>
            <span>
              {fee > 0 ? formatBRL(fee) : "Grátis"} · {delivery.days} {delivery.days === 1 ? "dia" : "dias"}
            </span>
          </div>
          <div className="flex justify-between pt-2 text-xl font-bold">
            <span>Total</span>
            <span className="text-neon">{formatBRL(totalCents + fee)}</span>
          </div>
        </div>
        {submitError && <p className="text-sm text-red-400">{submitError}</p>}
        <button className="btn w-full !py-3.5" disabled={busy}>
          {busy ? "Enviando..." : "Confirmar reserva"}
        </button>
        <p className="text-xs text-neutral-500">
          A reserva é apenas um registro. Nenhum pagamento é realizado agora.
        </p>
      </aside>
    </form>
  );
}
