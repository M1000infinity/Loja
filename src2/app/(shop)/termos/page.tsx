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
          pagamento (Pix ou dinheiro) é combinado diretamente com a loja.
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
          Nome, Instagram, WhatsApp e endereço de entrega são usados apenas para atender a sua
          reserva.
        </p>
      </InfoCard>
    </InfoPage>
  );
}
