"use client";

import { useEffect, useState } from "react";
import { Check, Loader2, Tag, X } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { formatBRL } from "@/lib/format";

type Props = {
  subtotalCents: number;
  /** Avisa o desconto aplicado (ou zero). */
  onDiscount: (discountCents: number) => void;
  compact?: boolean;
};

type Applied = {
  code: string;
  description: string | null;
  discountCents: number;
};

export default function CouponBox({ subtotalCents, onDiscount, compact = false }: Props) {
  const { couponCode, setCouponCode } = useCart();
  const [input, setInput] = useState("");
  const [applied, setApplied] = useState<Applied | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Revalida quando o subtotal muda (ex.: quantidade alterada).
  useEffect(() => {
    let cancelled = false;
    const code = applied?.code ?? couponCode;
    if (!code || subtotalCents <= 0) {
      onDiscount(0);
      return;
    }
    fetch("/api/cupom/validar", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code, subtotalCents }),
    })
      .then(async (r) => ({ ok: r.ok, data: await r.json().catch(() => ({})) }))
      .then(({ ok, data }) => {
        if (cancelled) return;
        if (ok && data.ok) {
          setApplied({
            code: data.code,
            description: data.description ?? null,
            discountCents: data.discountCents,
          });
          setCouponCode(data.code);
          setError("");
          onDiscount(data.discountCents);
        } else {
          setApplied(null);
          onDiscount(0);
          if (applied) setError(data.error || "Cupom inválido.");
        }
      })
      .catch(() => {
        if (!cancelled) onDiscount(0);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotalCents]);

  async function apply(e?: React.FormEvent) {
    e?.preventDefault();
    const code = input.trim();
    if (!code) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/cupom/validar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code, subtotalCents }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setApplied(null);
        onDiscount(0);
        setError(data.error || "Cupom inválido.");
        return;
      }
      setApplied({
        code: data.code,
        description: data.description ?? null,
        discountCents: data.discountCents,
      });
      setCouponCode(data.code);
      setInput("");
      onDiscount(data.discountCents);
    } catch {
      setError("Não foi possível validar o cupom.");
    } finally {
      setBusy(false);
    }
  }

  function remove() {
    setApplied(null);
    setInput("");
    setError("");
    setCouponCode(null);
    onDiscount(0);
  }

  return (
    <div className={compact ? "space-y-2" : "space-y-3 rounded-xl border border-line bg-background/40 p-4"}>
      {!compact && (
        <p className="flex items-center gap-2 text-sm font-semibold">
          <Tag size={15} className="text-neon" /> Cupom de desconto
        </p>
      )}

      {applied ? (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-neon/40 bg-neon/5 px-3 py-2">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-neon">
              <Check size={14} /> {applied.code}
            </p>
            <p className="truncate text-xs text-neutral-400">
              {applied.description || "Cupom aplicado"} · −{formatBRL(applied.discountCents)}
            </p>
          </div>
          <button
            type="button"
            onClick={remove}
            aria-label="Remover cupom"
            className="cursor-pointer rounded-full p-1 text-neutral-400 transition-colors hover:text-red-400"
          >
            <X size={16} />
          </button>
        </div>
      ) : (
        <form onSubmit={apply} className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value.toUpperCase())}
            placeholder="Código do cupom"
            aria-label="Código do cupom"
            maxLength={32}
            className="input !py-2.5 uppercase"
            autoCapitalize="characters"
          />
          <button type="submit" className="btn shrink-0 !px-4 !py-2.5" disabled={busy || !input.trim()}>
            {busy ? <Loader2 size={15} className="animate-spin" /> : "Aplicar"}
          </button>
        </form>
      )}

      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  );
}
