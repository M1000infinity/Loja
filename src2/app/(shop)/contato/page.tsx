import type { Metadata } from "next";
import { MessageCircle } from "lucide-react";
import InfoPage, { InfoCard } from "@/components/ui/InfoPage";
import { getSettings, whatsappUrl } from "@/lib/config";

export const metadata: Metadata = { title: "Contato" };

export default function ContactPage() {
  const { whatsapp } = getSettings();
  return (
    <InfoPage title="Contato" intro="O atendimento é feito exclusivamente pelo WhatsApp.">
      <InfoCard title="WhatsApp">
        {whatsapp ? (
          <>
            <p>Fale com a gente para tirar dúvidas ou acompanhar sua reserva.</p>
            <a
              href={whatsappUrl(whatsapp, "Olá! Gostaria de mais informações.")}
              target="_blank"
              rel="noopener noreferrer"
              className="btn mt-2 !bg-[#25d366] !text-white"
            >
              <MessageCircle size={18} /> Abrir conversa
            </a>
          </>
        ) : (
          <p>O número de atendimento ainda não foi configurado.</p>
        )}
      </InfoCard>
    </InfoPage>
  );
}
