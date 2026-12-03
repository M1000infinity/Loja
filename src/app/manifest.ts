import type { MetadataRoute } from "next";

/**
 * Manifest do PWA (instalável no iPhone via Compartilhar → Adicionar à Tela
 * de Início). Ícones são quadrados e opacos — o iOS aplica a máscara.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Loja · Catálogo e reservas",
    short_name: "Loja",
    description: "Catálogo de produtos e reservas online.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0b0a09",
    theme_color: "#0b0a09",
    lang: "pt-BR",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
