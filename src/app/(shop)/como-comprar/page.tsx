import type { Metadata } from "next";
import Link from "next/link";
import InfoPage, { InfoCard } from "@/components/ui/InfoPage";

export const metadata: Metadata = { title: "Como comprar" };

export default function HowToBuyPage() {
  return (
    <InfoPage
      title="Como comprar"
      intro="A compra é feita por reserva: você escolhe a entrega padrão ou combina outra forma com a loja."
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
      <InfoCard index="03" title="Preencha seus dados e escolha a entrega">
        <p>
          Informe nome, Instagram e WhatsApp. Não pedimos CPF nem dados de pagamento.
          Escolha a <strong>entrega padrão</strong> (com endereço e prazo) ou
          <strong> combinar outra forma de entrega/retirada</strong>.
        </p>
      </InfoCard>
      <InfoCard index="04" title="Escolha a forma de pagamento">
        <p>Pix ou dinheiro. Cartão não está disponível.</p>
      </InfoCard>
      <InfoCard index="05" title="Confirme e, se precisar, combine no WhatsApp">
        <p>
          Na entrega padrão, a loja usa o endereço informado. Se você escolheu combinar
          outra forma, a página da reserva mostra um botão para falar no WhatsApp depois
          do pagamento e combinar local, retirada e horário.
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
