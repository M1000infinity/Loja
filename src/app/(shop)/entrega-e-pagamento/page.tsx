import type { Metadata } from "next";
import InfoPage, { InfoCard } from "@/components/ui/InfoPage";
import { getSettings } from "@/lib/config";
import { formatBRL } from "@/lib/format";

export const metadata: Metadata = { title: "Entrega e pagamento" };

export default function DeliveryPaymentPage() {
  const { delivery } = getSettings();
  return (
    <InfoPage title="Entrega e pagamento">
      <InfoCard title="Área de entrega">
        <p>
          Entregamos somente em <b className="text-white">{delivery.city}/{delivery.uf}</b>, CEP{" "}
          <b className="text-white">{delivery.cepFormatted}</b>. Esse CEP é fixo e não pode ser
          alterado no pedido.
        </p>
        <p>Não há retirada no local.</p>
      </InfoCard>
      <InfoCard title="Ponto de referência">
        <p>
          Na reserva você informa bairro, endereço, número e um ponto de referência para facilitar
          a localização.
        </p>
      </InfoCard>
      <InfoCard title="Taxa e prazo">
        <p>
          {delivery.feeCents > 0
            ? `Taxa de entrega: ${formatBRL(delivery.feeCents)}.`
            : "Sem taxa de entrega."}{" "}
          Prazo estimado: {delivery.days} {delivery.days === 1 ? "dia" : "dias"}.
        </p>
      </InfoCard>
      <InfoCard title="Formas de pagamento">
        <p>
          <b className="text-white">Pix</b> ou <b className="text-white">dinheiro</b>. Em dinheiro
          você pode informar para quanto precisa de troco.
        </p>
        <p>Cartão não está disponível.</p>
      </InfoCard>
    </InfoPage>
  );
}
