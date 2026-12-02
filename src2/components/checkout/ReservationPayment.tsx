"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Clock, Copy, Loader2, QrCode } from "lucide-react";
import CopyButton from "@/components/checkout/CopyButton";
import { scrollToManualPix } from "@/components/checkout/ManualPixSection";

type View = {
  automatic: true;
  status: string;
  providerStatus?: string | null;
  qrPayload?: string | null;
  qrImageBase64?: string | null;
  amountCents: number;
  expiresAt?: string | null;
  paidAt?: string | null;
  error?: string | null;
};

const LABEL: Record<string, string> = {
  creating: "Gerando a cobrança…",
  awaiting_payment: "Aguardando o pagamento",
  in_review: "Em análise pelo banco",
  paid: "Pagamento confirmado",
  refunded: "Pagamento estornado",
  failed: "Não foi possível gerar o Pix automático",
  pending: "Aguardando a cobrança",
};

/**
 * Pix automático: mostra a cobrança emitida pelo PSP e consulta o status
 * a cada 5 s até confirmar. A confirmação real vem do webhook (validado e
 * conferido no servidor) — esta tela só reflete o estado.
 */
export default function ReservationPayment({
  reservationId,
  initial,
}: {
  reservationId: string;
  initial: View;
}) {
  const [view, setView] = useState<View>(initial);
  const [checking, setChecking] = useState(false);

  const settled = view.status === "paid" || view.status === "refunded";

  useEffect(() => {
    if (settled) return;
    let cancelled = false;
    const tick = async () => {
      try {
        setChecking(true);
        const res = await fetch(`/api/reserva/${reservationId}/pagamento`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as Partial<View>;
        if (!cancelled && data && typeof data.status === "string")
          setView((prev) => ({ ...prev, ...data }) as View);
      } catch {
        /* rede instável: tenta de novo no próximo ciclo */
      } finally {
        if (!cancelled) setChecking(false);
      }
    };
    const id = window.setInterval(tick, 5000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [reservationId, settled]);

  if (view.status === "paid") {
    return (
      <section className="rounded-2xl border border-neon/40 bg-neon/5 p-6">
        <h2 className="flex items-center gap-2 font-display font-semibold text-neon">
          <CheckCircle2 size={18} /> Pagamento confirmado
        </h2>
        <p className="mt-2 text-neutral-300">
          Recebemos o Pix da sua reserva. A loja já pode organizar a entrega.
        </p>
        {view.paidAt && (
          <p className="mt-1 text-xs text-neutral-500">
            Confirmado em {new Date(view.paidAt).toLocaleString("pt-BR")}
          </p>
        )}
      </section>
    );
  }

  if (view.status === "refunded") {
    return (
      <section className="rounded-2xl border border-amber-400/40 bg-amber-400/5 p-6">
        <h2 className="font-display font-semibold text-amber-300">Pagamento estornado</h2>
        <p className="mt-2 text-neutral-300">
          O Pix desta reserva foi devolvido. Fale com a loja pelo WhatsApp para resolver.
        </p>
      </section>
    );
  }

  const canPay = view.status === "awaiting_payment" || view.status === "in_review";
  const payload = view.qrPayload ?? "";

  return (
    <section className="rounded-2xl border border-line bg-surface p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-display font-semibold">
          <QrCode size={18} className="text-neon" /> Pix da reserva
        </h2>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-[11px] text-neutral-400">
          {checking ? <Loader2 size={12} className="animate-spin" /> : <Clock size={12} />}
          {checking ? "Verificando…" : "Atualiza sozinho"}
        </span>
      </div>

      <p className="mt-1 text-xs text-neutral-500">
        {LABEL[view.status] ?? "Aguardando"} · valor {formatBRL(view.amountCents)}
      </p>

      {canPay && payload ? (
        <div className="mt-4 space-y-4">
          {view.qrImageBase64 && (
            <div className="flex flex-col items-center gap-2">
              <div className="rounded-2xl border border-line bg-white p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`data:image/png;base64,${view.qrImageBase64}`}
                  alt="QR Code Pix"
                  width={200}
                  height={200}
                />
              </div>
              <p className="text-xs text-neutral-500">
                Aponte a câmera do app do seu banco para o QR Code.
              </p>
            </div>
          )}

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
              Pix copia e cola
            </p>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-background p-3">
              <code className="min-w-0 break-all text-xs text-neutral-300">{payload}</code>
              <CopyButton text={payload} label="Copiar código" />
            </div>
          </div>

          <p className="text-xs text-neutral-500">
            O QR Code é único para esta reserva. A confirmação aparece aqui automaticamente
            após o pagamento.
          </p>
          <button
            type="button"
            onClick={scrollToManualPix}
            className="text-xs text-neutral-500 underline-offset-2 hover:text-neutral-300 hover:underline"
          >
            Problemas com o QR? Usar o Pix manual da loja
          </button>
        </div>
      ) : (
        <div className="mt-4 space-y-2 text-sm text-neutral-300">
          {view.status === "failed" ? (
            <>
              <p>
                O Pix automático não pôde ser gerado agora. Sua reserva{" "}
                <b className="text-white">continua registrada</b> — fale com a loja pelo
                WhatsApp para receber o Pix.
              </p>
              <button
                type="button"
                onClick={scrollToManualPix}
                className="inline-flex items-center gap-1 text-xs text-neon hover:underline"
              >
                Ver Pix copia e cola manual <Copy size={12} />
              </button>
            </>
          ) : (
            <p className="flex items-center gap-2 text-neutral-400">
              <Loader2 size={14} className="animate-spin" /> Gerando o Pix da reserva…
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function formatBRL(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
