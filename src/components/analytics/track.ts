"use client";

type ClientEvent = "view_item" | "add_to_cart" | "begin_checkout" | "whatsapp_click";

/** Envio discreto de eventos para o painel interno. */
export function track(type: ClientEvent, productId?: string) {
  if (typeof window === "undefined") return;
  const body = JSON.stringify({ type, ...(productId ? { productId } : {}) });
  try {
    if (navigator.sendBeacon) {
      const blob = new Blob([body], { type: "application/json" });
      if (navigator.sendBeacon("/api/evento", blob)) return;
    }
  } catch {
    /* cai para fetch */
  }
  fetch("/api/evento", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => {});
}
