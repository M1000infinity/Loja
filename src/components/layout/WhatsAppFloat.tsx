import { MessageCircle } from "lucide-react";
import { getSettings, whatsappUrl } from "@/lib/config";

/** Botão flutuante. Só aparece se WHATSAPP_NUMBER estiver configurado. */
export default function WhatsAppFloat() {
  const { whatsapp } = getSettings();
  if (!whatsapp) return null;
  return (
    <a
      href={whatsappUrl(whatsapp, "Olá! Tenho uma dúvida.")}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Falar no WhatsApp"
      data-reveal="scale"
      data-delay="1.2"
      className="pulse-ring fixed bottom-5 right-5 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-[#25d366] text-white shadow-xl shadow-black/50 transition-transform duration-300 hover:scale-110"
    >
      <MessageCircle size={26} fill="currentColor" strokeWidth={1.5} />
    </a>
  );
}
