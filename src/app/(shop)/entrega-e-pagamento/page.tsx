import type { Metadata } from "next";
import InfoPage, { InfoCard } from "@/components/ui/InfoPage";
import { isAutomaticPixAvailable } from "@/lib/payments";

export const metadata: Metadata = { title: "Entrega e pagamento" };
export const dynamic = "force-dynamic";

export default function DeliveryPaymentPage() {
  const automaticPix = isAutomaticPixAvailable();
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
      <InfoCard title="Sem CPF nesta loja">
        <p>
          O checkout não pede CPF nem dados de pagamento. Você informa nome,
          Instagram, WhatsApp e a forma de entrega.
          {automaticPix
            ? " No Pix, os dados exigidos pelo provedor são preenchidos diretamente no ambiente seguro do Asaas."
            : ""}
        </p>
      </InfoCard>
      <InfoCard title="Formas de pagamento">
        <p>
          <b className="text-white">Pix</b> ou <b className="text-white">dinheiro</b>. No
          Pix, o QR Code e o código copia e cola aparecem depois da reserva.
          {automaticPix
            ? " O pagamento é feito na página segura do Asaas e a confirmação é automática."
            : " A loja confere o recebimento e confirma a reserva."}
          Em dinheiro, você pode informar para quanto precisa de troco.
        </p>
        <p>Cartão não está disponível.</p>
      </InfoCard>
      <InfoCard title="Confirmação">
        <p>
          {automaticPix
            ? "O Pix é confirmado automaticamente pelo Asaas. No dinheiro, a loja confirma o recebimento e atualiza o status da reserva."
            : "A loja confirma o recebimento do Pix ou do pagamento e atualiza o status da reserva. Envie o comprovante pelo WhatsApp para agilizar."}
        </p>
      </InfoCard>
    </InfoPage>
  );
}
