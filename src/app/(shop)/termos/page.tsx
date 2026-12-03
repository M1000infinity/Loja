import type { Metadata } from "next";
import InfoPage, { InfoCard } from "@/components/ui/InfoPage";

export const metadata: Metadata = { title: "Termos de uso" };

export default function TermsPage() {
  return (
    <InfoPage title="Termos de uso">
      <InfoCard title="Maioridade">
        <p>Produto destinado a maiores de 18 anos.</p>
      </InfoCard>
      <InfoCard title="Reserva">
        <p>
          A reserva é apenas um registro do pedido. Nenhum pagamento é processado no site; o
          pagamento (Pix ou dinheiro) e a entrega/retirada são combinados diretamente com a
          loja pelo WhatsApp.
        </p>
      </InfoCard>
      <InfoCard title="Preços e disponibilidade">
        <p>
          Os valores exibidos são recalculados no servidor no momento da reserva. Produtos
          esgotados não podem ser reservados.
        </p>
      </InfoCard>
      <InfoCard title="Dados">
        <p>
          Nome, Instagram, WhatsApp e a preferência de entrega informada são usados apenas
          para atender a sua reserva. Não solicitamos CPF no site. A entrega pode ser a
          padrão (com endereço informado no checkout e frete grátis) ou combinada pelo
          WhatsApp, conforme a opção escolhida.
        </p>
      </InfoCard>
    </InfoPage>
  );
}
