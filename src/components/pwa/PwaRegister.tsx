"use client";

import { useEffect } from "react";

/**
 * Registra o service worker do PWA.
 *
 * - Só em produção e em contexto seguro (HTTPS) — em desenvolvimento o SW
 *   atrapalha o HMR e não há HTTPS.
 * - O service worker em si não cacheia /admin, /api nem /reserva.
 */
export default function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    if (!window.isSecureContext) return;

    const register = () => {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
        /* PWA é melhoria progressiva: falha silenciosa */
      });
    };

    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
  }, []);

  return null;
}
