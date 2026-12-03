import type { Metadata } from "next";
import InfoPage, { InfoCard } from "@/components/ui/InfoPage";

export const metadata: Metadata = { title: "Entrega e pagamento" };

export default function DeliveryPaymentPage() {
  return (
    <InfoPage
      title="Entrega e pagamento"
      intro="Você escolhe a entrega padrão ou combina outra forma de entrega/retirada com a loja."
    >
      <InfoCard title="Duas formas de receber">
        <p>
          <b className="text-white">Entrega padrão:</b> informe bairro, endereço,
          número e ponto de referência. O frete é grátis.
        </p>
        <p>
          <b className="text-white">Combinar outra forma de entrega:</b> se preferir
          retirar, receber em outro local ou combinar um horário, escolha essa opção.
          Depois do pagamento, você fala direto com a loja no WhatsApp.
        </p>
      </InfoCard>
      <InfoCard title="Sem CPF no site">
        <p>
          O checkout não pede CPF nem dados de pagamento. Você informa nome, Instagram,
          WhatsApp e a forma de entrega.
        </p>
      </InfoCard>
      <InfoCard title="Formas de pagamento">
        <p>
          <b className="text-white">Pix</b> ou <b className="text-white">dinheiro</b>. No
          Pix, a chave e o código copia e cola aparecem depois da reserva. Em dinheiro,
          você pode informar para quanto precisa de troco.
        </p>
        <p>Cartão não está disponível.</p>
      </InfoCard>
      <InfoCard title="Confirmação">
        <p>
          A loja confirma o recebimento do Pix ou do pagamento e atualiza o status da
          reserva. Envie o comprovante pelo WhatsApp para agilizar.
        </p>
      </InfoCard>
    </InfoPage>
  );
}
