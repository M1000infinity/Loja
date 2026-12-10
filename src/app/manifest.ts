import type { MetadataRoute } from "next";

/** Ícones gerados dinamicamente para refletir a imagem selecionada no admin. */
export const dynamic = "force-dynamic";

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
      { src: "/icone?size=192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icone?size=512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icone?size=512&maskable=1", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
