import type { Metadata } from "next";
import { getSettings } from "@/lib/config";
import Breadcrumb from "@/components/ui/Breadcrumb";
import AnimatedText from "@/components/motion/AnimatedText";
import CheckoutForm from "@/components/checkout/CheckoutForm";

export const metadata: Metadata = { title: "Finalizar reserva" };

export default function ReservationPage() {
  const { delivery } = getSettings();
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
        <AnimatedText as="h1" text="Finalizar reserva" className="text-3xl font-bold sm:text-4xl" />
      </div>
      <CheckoutForm
        delivery={{
          cepFormatted: delivery.cepFormatted,
          city: delivery.city,
          uf: delivery.uf,
          feeCents: delivery.feeCents,
          days: delivery.days,
        }}
      />
    </>
  );
}
