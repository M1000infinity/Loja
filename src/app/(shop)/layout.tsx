import type { ReactNode } from "react";
import AgeGate from "@/components/AgeGate";
import AnnouncementBar from "@/components/layout/AnnouncementBar";
import Header from "@/components/layout/Header";
import CartDrawer from "@/components/CartDrawer";
import Footer from "@/components/Footer";
import WhatsAppFloat from "@/components/layout/WhatsAppFloat";
import InstallHint from "@/components/pwa/InstallHint";

// Configurações vêm de variáveis de ambiente: sempre lidas em runtime.
export const dynamic = "force-dynamic";

export default function ShopLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <AgeGate />
      <AnnouncementBar />
      <Header />
      <CartDrawer />
      <main className="mx-auto min-h-[60vh] max-w-7xl px-4">{children}</main>
      <Footer />
      <WhatsAppFloat />
      <InstallHint />
    </>
  );
}
