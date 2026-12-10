import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/poppins/600.css";
import "@fontsource/poppins/700.css";
import "./globals.css";
import "./_motion.css";
import { CartProvider } from "@/context/CartContext";
import MotionProvider from "@/components/motion/MotionProvider";
import PwaRegister from "@/components/pwa/PwaRegister";

export const metadata: Metadata = {
  title: { default: "Loja", template: "%s | Loja" },
  description: "Catálogo de produtos e reservas online.",
  applicationName: "Loja",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Loja",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/icone?size=192", sizes: "192x192", type: "image/png" },
      { url: "/icone?size=512", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icone?size=180", sizes: "180x180", type: "image/png" }],
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0b0a09",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        {/* iOS: abre em tela cheia ao adicionar à Tela de Início. */}
        <meta name="mobile-web-app-capable" content="yes" />
        <noscript>
          {/* Sem JS: nada fica escondido esperando animação. */}
          <style>{`[data-reveal]{opacity:1!important}[data-split] .split-inner{transform:none!important}`}</style>
        </noscript>
      </head>
      <body className="min-h-screen antialiased">
        <CartProvider>
          <MotionProvider />
          <PwaRegister />
          {children}
        </CartProvider>
      </body>
    </html>
  );
}
