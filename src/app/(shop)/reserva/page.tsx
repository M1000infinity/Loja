import type { Metadata } from "next";
import Breadcrumb from "@/components/ui/Breadcrumb";
import AnimatedText from "@/components/motion/AnimatedText";
import CheckoutForm from "@/components/checkout/CheckoutForm";

export const metadata: Metadata = { title: "Finalizar reserva" };

export default function ReservationPage() {
  return (
    <>
      <Breadcrumb
        items={[
          { label: "Início", href: "/" },
          { label: "Carrinho", href: "/carrinho" },
          { label: "Finalizar reserva" },
        ]}
      />
      <div className="pb-8 pt-4">
        <AnimatedText
          as="h1"
          text="Finalizar reserva"
          className="text-3xl font-bold sm:text-4xl"
        />
      </div>
      <CheckoutForm />
    </>
  );
}
