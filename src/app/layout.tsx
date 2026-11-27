import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/poppins/600.css";
import "@fontsource/poppins/700.css";
import "./globals.css";
import { CartProvider } from "@/context/CartContext";
import MotionProvider from "@/components/motion/MotionProvider";

export const metadata: Metadata = {
  title: { default: "Loja", template: "%s | Loja" },
  description: "Catálogo de produtos e reservas online.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        {/* Sem JS: nada fica escondido esperando animação. */}
        <noscript>
          <style>{`[data-reveal]{opacity:1!important}[data-split] .split-inner{transform:none!important}`}</style>
        </noscript>
      </head>
      <body className="min-h-screen antialiased">
        <CartProvider>
          <MotionProvider />
          {children}
        </CartProvider>
      </body>
    </html>
  );
}
