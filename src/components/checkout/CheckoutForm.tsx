"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Banknote,
  MapPin,
  MessageCircle,
  PackageCheck,
  QrCode,
  Truck,
  LocateFixed,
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
import {
  IBIRUBA_NEIGHBORHOODS,
  IBIRUBA_REFERENCES,
  IBIRUBA_REGIONS,
  IBIRUBA_STREETS,
} from "@/lib/ibiruba";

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
  city: string;
  uf: string;
  cep: string;
};

const initial: Form = {
  name: "",
  instagram: "",
  whatsapp: "",
  deliveryMethod: "standard",
  deliveryRegion: "sede",
  deliveryNote: "",
  neighborhood: "",
  address: "",
  number: "",
  complement: "",
  reference: "",
  paymentMethod: "pix",
  changeFor: "",
  city: "",
  uf: "RS",
  cep: "",
};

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
  const [form, setForm] = useState<Form>(() => {
    const defaults = { ...initial, city: delivery.city, uf: delivery.uf, cep: delivery.cepFormatted };
    if (typeof window === "undefined") return defaults;
    try {
      const saved = JSON.parse(localStorage.getItem("loja-delivery-address-v1") || "null") as Partial<Form> | null;
      if (!saved) return defaults;
      const keys: (keyof Form)[] = ["deliveryRegion", "neighborhood", "address", "number", "complement", "reference", "city", "uf", "cep"];
      const restored = { ...defaults };
      for (const key of keys) if (typeof saved[key] === "string") (restored as Record<string, unknown>)[key] = saved[key];
      return restored;
    } catch { return defaults; }
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState("");
  const [busy, setBusy] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const [discountCents, setDiscountCents] = useState(0);
  const [regionId, setRegionId] = useState(() => typeof window !== "undefined" ? (() => { try { return JSON.parse(localStorage.getItem("loja-delivery-address-v1") || "null")?.deliveryRegion || IBIRUBA_REGIONS[0].id; } catch { return IBIRUBA_REGIONS[0].id; } })() : IBIRUBA_REGIONS[0].id);
  const [locating, setLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState("");

  // Endereço salvo somente neste navegador/dispositivo; dados não são sincronizados até enviar a reserva.
  useEffect(() => {
    try {
      const { deliveryRegion, neighborhood, address, number, complement, reference, city, uf, cep } = form;
      localStorage.setItem("loja-delivery-address-v1", JSON.stringify({ deliveryRegion, neighborhood, address, number, complement, reference, city, uf, cep }));
    } catch { /* armazenamento local opcional */ }
  }, [form]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const standard = form.deliveryMethod === "standard";
  const region = IBIRUBA_REGIONS.find((item) => item.id === regionId) ?? IBIRUBA_REGIONS[0];
  const neighborhoodOptions = [
    ...new Set([...region.neighborhoods, ...IBIRUBA_NEIGHBORHOODS]),
  ];
  const streetOptions = [
    ...new Set(
      IBIRUBA_STREETS.filter(
        (street) =>
          !form.neighborhood ||
          street.neighborhood === form.neighborhood ||
          region.neighborhoods.includes(street.neighborhood),
      ).map((street) => street.name),
    ),
  ];

  // Frete grátis: a loja não cobra entrega no checkout.
  const total = Math.max(0, totalCents - discountCents);
  const totalSavingsCents = items.reduce(
    (sum, i) =>
      sum +
      (discountInfo(i.unitPriceCents, i.compareAtPriceCents)?.savingsCents ?? 0) *
        i.quantity,
    0,
  );

  async function findCurrentAddress() {
    setLocationMessage("");
    if (!navigator.geolocation) {
      setLocationMessage("Este navegador não disponibiliza localização. Preencha o endereço manualmente.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(async (position) => {
      try {
        const { latitude, longitude, accuracy } = position.coords;
        // A busca reversa só ocorre após o toque e a autorização do usuário.
        const url = new URL("https://nominatim.openstreetmap.org/reverse");
        url.search = new URLSearchParams({ format: "jsonv2", lat: String(latitude), lon: String(longitude), zoom: "18", addressdetails: "1" }).toString();
        const response = await fetch(url.toString(), { headers: { Accept: "application/json" } });
        if (!response.ok) throw new Error("Não foi possível localizar o endereço agora.");
        const data = await response.json();
        const a = data.address ?? {};
        const road = a.road || a.pedestrian || a.residential || a.footway || "";
        const city = a.city || a.town || a.village || a.municipality || a.county || "";
        const stateCode = String(a["ISO3166-2-lvl4"] ?? "").split("-").pop();
        const stateMap: Record<string, string> = { "Rio Grande do Sul": "RS", "Santa Catarina": "SC", Paraná: "PR", "São Paulo": "SP", "Rio de Janeiro": "RJ", "Minas Gerais": "MG" };
        const uf = (stateCode && stateCode.length === 2 ? stateCode : stateMap[a.state] || "").toUpperCase();
        const zip = String(a.postcode ?? "").replace(/\D/g, "").slice(0, 8);
        const neighborhood = a.suburb || a.neighbourhood || a.quarter || "";
        setForm((current) => ({ ...current, address: road || current.address, number: a.house_number || current.number, neighborhood: neighborhood || current.neighborhood, city: city || current.city, uf: uf || current.uf, cep: zip.length === 8 ? `${zip.slice(0, 5)}-${zip.slice(5)}` : current.cep }));
        setLocationMessage(`Endereço aproximado encontrado. Precisão indicada pelo dispositivo: ${Math.round(accuracy)} m. Confira rua e número antes de continuar.`);
      } catch (error) {
        setLocationMessage((error as Error).message || "Não foi possível converter a localização em endereço. Preencha manualmente.");
      } finally { setLocating(false); }
    }, (error) => {
      setLocating(false);
      setLocationMessage(error.code === error.PERMISSION_DENIED ? "Permita o acesso à localização no navegador ou preencha o endereço manualmente." : "Não conseguimos obter sua localização. Confira o GPS e tente novamente.");
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
  }

  function clearSavedAddress() {
    try { localStorage.removeItem("loja-delivery-address-v1"); } catch { /* ignore */ }
    setForm((current) => ({ ...current, deliveryRegion: "sede", neighborhood: "", address: "", number: "", complement: "", reference: "", city: delivery.city, uf: delivery.uf, cep: delivery.cepFormatted }));
    setRegionId("sede");
    setLocationMessage("Endereço salvo neste dispositivo apagado.");
  }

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
          referralCode: (() => { try { return localStorage.getItem("loja-referral-attribution-v1"); } catch { return null; } })(),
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
      try { localStorage.removeItem("loja-referral-attribution-v1"); } catch { /* armazenamento opcional */ }
      clearCart();
      if (data.payment?.automatic && data.payment?.status === "error") {
        // O pedido foi criado, mas a cobrança falhou: a página mostra o
        // fallback manual para não deixar o cliente sem opção.
        setSubmitError(
          "O pedido foi registrado, mas o pagamento automático não respondeu. Tente gerar novamente na próxima página ou fale com a loja.",
        );
      }
      if (form.paymentMethod === "pix" && data.payment?.automatic && data.payment?.status === "pending" && data.payment?.checkoutUrl) {
        // Navegação na mesma aba evita bloqueadores de pop-up comuns em navegadores móveis.
        window.location.assign(data.payment.checkoutUrl);
        return;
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
      className="mx-auto grid w-full max-w-3xl gap-6 pb-24 lg:pb-0"
    >
      <TrackEvent type="begin_checkout" />
      {automaticPix && (
        <p className="rounded-xl border border-emerald-400/30 bg-emerald-400/5 p-3 text-sm text-emerald-300">
          Pix com confirmação automática: o pagamento é feito na página segura
          do Asaas. Nenhum dado de pagamento é preenchido nesta loja.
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
            Nesta etapa pedimos somente os dados para contato e entrega.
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
              <div className="rounded-xl border border-line bg-background p-3">
                <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                  <label className="block text-sm">
                    <span className="mb-1 block text-neutral-400">
                      Região da entrega *
                    </span>
                    <select
                      className="input"
                      value={regionId}
                      onChange={(e) => {
                        const next = IBIRUBA_REGIONS.find(
                          (item) => item.id === e.target.value,
                        );
                        setRegionId(e.target.value);
                        set("deliveryRegion", e.target.value);
                        if (next) set("cep", next.cep);
                        if (next) {
                          set("neighborhood", next.neighborhoods[0] ?? "");
                        }
                      }}
                    >
                      {IBIRUBA_REGIONS.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="flex flex-wrap gap-2 text-xs text-neutral-400 sm:justify-end">
                    <span className="rounded-lg border border-line px-2.5 py-2">
                      {form.city}/{form.uf}
                    </span>
                    <span className="rounded-lg border border-line px-2.5 py-2">
                      CEP {region.cep}
                    </span>
                  </div>
                </div>
                <p className="mt-2 text-xs text-neutral-500">
                  Frete grátis. Toque nas sugestões para preencher mais rápido.
                </p>
              </div>

              <div className="space-y-2 rounded-xl border border-neon/20 bg-neon/5 p-3">
                <button type="button" onClick={findCurrentAddress} disabled={locating} className="btn btn-ghost min-h-11 w-full justify-center !border-neon/40 !text-neon sm:w-auto">
                  <LocateFixed size={17} /> {locating ? "Buscando endereço…" : "Usar minha localização atual"}
                </button>
                <p className="text-xs leading-relaxed text-neutral-400">A localização exige sua autorização. O GPS pode não chegar a 5 metros; confira o endereço sugerido. Após seu toque, as coordenadas são consultadas no <a className="underline underline-offset-2" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> para encontrar o endereço; não guardamos suas coordenadas.</p>
                {locationMessage && <p role="status" className="text-xs leading-relaxed text-neutral-300">{locationMessage}</p>}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm" data-error={!!errors.neighborhood}>
                  <span className="mb-1 block text-neutral-400">Bairro *</span>
                  <input
                    className="input"
                    list="ibiruba-bairros"
                    value={form.neighborhood ?? ""}
                    onChange={(e) => set("neighborhood", e.target.value)}
                    aria-invalid={!!errors.neighborhood}
                    placeholder="Digite ou escolha"
                    autoComplete="address-level3"
                  />
                  <datalist id="ibiruba-bairros">
                    {neighborhoodOptions.map((name) => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                  {errors.neighborhood && (
                    <span className="mt-1 block text-xs text-red-400">
                      {errors.neighborhood}
                    </span>
                  )}
                </label>
                <label className="block text-sm" data-error={!!errors.address}>
                  <span className="mb-1 block text-neutral-400">Rua/Avenida *</span>
                  <input
                    className="input"
                    list="ibiruba-ruas"
                    value={form.address ?? ""}
                    onChange={(e) => set("address", e.target.value)}
                    aria-invalid={!!errors.address}
                    placeholder="Digite ou escolha a rua"
                    autoComplete="address-line1"
                  />
                  <datalist id="ibiruba-ruas">
                    {streetOptions.map((name) => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                  {errors.address && (
                    <span className="mt-1 block text-xs text-red-400">
                      {errors.address}
                    </span>
                  )}
                </label>
                {field("number", "Número *", {
                  inputMode: "numeric",
                  placeholder: "Ex.: 123",
                  autoComplete: "address-line2",
                })}
                {field("complement", "Complemento", {
                  placeholder: "Casa, apto, fundos…",
                })}
                {field("city", "Cidade *", { autoComplete: "address-level2", placeholder: "Cidade" })}
                {field("uf", "Estado (UF) *", { autoComplete: "address-level1", maxLength: 2, placeholder: "RS" })}
                {field("cep", "CEP", { inputMode: "numeric", autoComplete: "postal-code", placeholder: "00000-000" })}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="mr-auto text-xs text-neutral-500">O endereço fica salvo somente neste aparelho para facilitar a próxima compra.</p>
                <button type="button" onClick={clearSavedAddress} className="min-h-11 rounded-xl px-3 text-xs text-neutral-400 underline underline-offset-4 hover:text-white">Apagar endereço salvo</button>
              </div>

              <div className="flex flex-wrap gap-2">
                {IBIRUBA_REFERENCES.slice(0, 8).map((reference) => (
                  <button
                    key={reference}
                    type="button"
                    onClick={() => set("reference", reference)}
                    className="rounded-full border border-line px-3 py-1.5 text-xs text-neutral-300 transition hover:border-neon hover:text-neon"
                  >
                    {reference.replace("Próximo à ", "").replace("Próximo ao ", "")}
                  </button>
                ))}
              </div>

              <label className="block text-sm" data-error={!!errors.reference}>
                <span className="mb-1 block text-neutral-400">
                  Ponto de referência *
                </span>
                <input
                  className="input"
                  list="ibiruba-referencias"
                  value={form.reference ?? ""}
                  onChange={(e) => set("reference", e.target.value)}
                  aria-invalid={!!errors.reference}
                  placeholder="Ex.: perto da praça, casa de esquina"
                />
                <datalist id="ibiruba-referencias">
                  {IBIRUBA_REFERENCES.map((reference) => (
                    <option key={reference} value={reference} />
                  ))}
                </datalist>
                {errors.reference && (
                  <span className="mt-1 block text-xs text-red-400">
                    {errors.reference}
                  </span>
                )}
              </label>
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
                  "Pague na página segura do Asaas.",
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
          <MapPin size={12} /> {form.city}/{form.uf}
        </p>
      </aside>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-background/95 px-3 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-7xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] text-neutral-500">Total com frete grátis</p>
            <p className="text-lg font-bold text-neon">{formatBRL(total)}</p>
          </div>
          <button className="btn min-h-11 shrink-0 !px-5 !py-3" disabled={busy}>
            {busy ? "Enviando..." : "Confirmar"}
          </button>
        </div>
      </div>
    </form>
  );
}
