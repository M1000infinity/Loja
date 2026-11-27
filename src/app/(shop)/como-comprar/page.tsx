import type { Metadata } from "next";
import Link from "next/link";
import InfoPage, { InfoCard } from "@/components/ui/InfoPage";
import { getSettings } from "@/lib/config";

export const metadata: Metadata = { title: "Como comprar" };

export default function HowToBuyPage() {
  const { delivery } = getSettings();
  return (
    <InfoPage
      title="Como comprar"
      intro="A compra é feita por reserva: você registra o pedido e combina o pagamento pelo WhatsApp."
    >
      <InfoCard index="01" title="Escolha os produtos">
        <p>Navegue pelas categorias ou use a busca e adicione os itens à sua reserva.</p>
      </InfoCard>
      <InfoCard index="02" title="Confira o carrinho">
        <p>Ajuste as quantidades e revise o subtotal antes de continuar.</p>
      </InfoCard>
      <InfoCard index="03" title="Preencha seus dados">
        <p>
          Informe nome, Instagram e WhatsApp. A entrega é feita em {delivery.city}/{delivery.uf}{" "}
          (CEP {delivery.cepFormatted}); você informa o endereço e um ponto de referência.
        </p>
      </InfoCard>
      <InfoCard index="04" title="Escolha a forma de pagamento">
        <p>Pix ou dinheiro. Cartão não está disponível.</p>
      </InfoCard>
      <InfoCard index="05" title="Confirme a reserva">
        <p>
          Ao confirmar, você recebe o número da reserva e pode enviar os detalhes diretamente
          pelo WhatsApp.
        </p>
      </InfoCard>
      <div data-reveal="" className="pt-4">
        <Link href="/produtos" className="btn">
          Ver produtos
        </Link>
      </div>
    </InfoPage>
  );
}
