import type { Metadata } from "next";
import Link from "next/link";
import InfoPage, { InfoCard } from "@/components/ui/InfoPage";

export const metadata: Metadata = { title: "Como comprar" };

export default function HowToBuyPage() {
  return (
    <InfoPage
      title="Como comprar"
      intro="A compra é feita por reserva: você registra o pedido e combina pagamento, entrega ou retirada pelo WhatsApp."
    >
      <InfoCard index="01" title="Escolha os produtos">
        <p>Navegue pelas categorias ou use a busca e adicione os itens à sua reserva.</p>
      </InfoCard>
      <InfoCard index="02" title="Confira o carrinho">
        <p>
          Ajuste as quantidades e revise o subtotal. O estoque é limitado: a reserva só é
          confirmada enquanto houver unidades disponíveis.
        </p>
      </InfoCard>
      <InfoCard index="03" title="Preencha seus dados">
        <p>
          Informe apenas nome, Instagram e WhatsApp. Não pedimos CPF, endereço nem dados
          de pagamento. Se quiser, deixe uma preferência de entrega ou retirada.
        </p>
      </InfoCard>
      <InfoCard index="04" title="Escolha a forma de pagamento">
        <p>Pix ou dinheiro. Cartão não está disponível.</p>
      </InfoCard>
      <InfoCard index="05" title="Combine a entrega e confirme">
        <p>
          Ao confirmar, você recebe o número da reserva e um botão para enviar os detalhes
          pelo WhatsApp. É por lá que vocês combinam local, entrega ou retirada, horário e
          uma eventual taxa de deslocamento.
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
