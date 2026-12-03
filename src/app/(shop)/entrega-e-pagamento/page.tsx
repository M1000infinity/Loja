import type { Metadata } from "next";
import InfoPage, { InfoCard } from "@/components/ui/InfoPage";

export const metadata: Metadata = { title: "Entrega e pagamento" };

export default function DeliveryPaymentPage() {
  return (
    <InfoPage
      title="Entrega e pagamento"
      intro="A entrega não é calculada automaticamente: tudo é combinado diretamente com a loja."
    >
      <InfoCard title="Entrega ou retirada combinada">
        <p>
          Depois de registrar a reserva, fale com a loja pelo WhatsApp para combinar o
          local, a forma de entrega ou retirada e o horário.
        </p>
        <p>
          Se houver taxa de deslocamento, ela será informada e combinada antes da entrega.
        </p>
      </InfoCard>
      <InfoCard title="Sem CPF e sem endereço no site">
        <p>
          O checkout não pede CPF, endereço nem dados de pagamento. Você informa apenas
          nome, Instagram e WhatsApp.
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
