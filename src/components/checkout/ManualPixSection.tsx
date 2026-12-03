"use client";

import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";

/**
 * Envolve o bloco de Pix manual: com o Pix automático ligado ele fica
 * escondido atrás de um link (fallback); sem provedor, aparece direto.
 *
 * `scrollToManualPix()` é chamado pelos botões da cobrança automática
 * (mesma página, sem estado compartilhado). O scroll roda no próprio clique
 * para não precisar de efeito sincronizando estado.
 */
export function scrollToManualPix() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event("manual-pix:open"));
}

export default function ManualPixSection({
  available,
  autoVisible = true,
  children,
}: {
  /** Se existe chave Pix configurada (senão não há o que mostrar). */
  available: boolean;
  /** Pix automático desligado ⇒ mostra desde o início. */
  autoVisible?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(autoVisible);

  useEffect(() => {
    const openFromEvent = () => {
      setOpen(true);
      // espera o React pintar o bloco antes de rolar até ele
      requestAnimationFrame(() => {
        document.getElementById("pix-manual")?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    };
    window.addEventListener("manual-pix:open", openFromEvent);
    return () => window.removeEventListener("manual-pix:open", openFromEvent);
  }, []);

  const show = useCallback(() => setOpen(true), []);

  if (!available) return null;

  return (
    <div id="pix-manual" className="mt-8 border-t border-line pt-6">
      {open ? (
        <>
          <h2 className="mb-3 font-display font-semibold">Pagamento manual · Pix</h2>
          {children}
        </>
      ) : (
        <button
          type="button"
          onClick={show}
          className="text-xs text-neutral-500 underline-offset-2 hover:text-neutral-300 hover:underline"
        >
          Mostrar também o Pix manual da loja
        </button>
      )}
    </div>
  );
}
