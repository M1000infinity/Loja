import type { Metadata } from "next";
import { getSettings } from "@/lib/config";
import Breadcrumb from "@/components/ui/Breadcrumb";
import AnimatedText from "@/components/motion/AnimatedText";
import CartView from "@/components/cart/CartView";

export const metadata: Metadata = { title: "Carrinho" };

export default function CartPage() {
  const { delivery } = getSettings();
  return (
    <>
      <Breadcrumb items={[{ label: "Início", href: "/" }, { label: "Carrinho" }]} />
      <div className="pb-8 pt-4">
        <AnimatedText as="h1" text="Seu carrinho" className="text-3xl font-bold sm:text-4xl" />
      </div>
      <CartView feeCents={delivery.feeCents} city={delivery.city} uf={delivery.uf} />
    </>
  );
}
