import Link from "next/link";
import { MessageCircle, ShieldCheck } from "lucide-react";
import { getSettings, whatsappUrl } from "@/lib/config";
import PushSubscribe from "@/components/pwa/PushSubscribe";

const col = "mb-3 text-sm font-semibold";
const li = "text-neutral-400 transition-colors hover:text-neon";

export default function Footer() {
  const { storeName, whatsapp, delivery } = getSettings();
  return (
    <footer className="mt-24 border-t border-line bg-surface">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="font-display text-xl font-bold">
            {storeName}
            <span className="text-neon">.</span>
          </p>
          <p className="mt-3 max-w-xs text-sm text-neutral-500">
            Escolha seus produtos e solicite sua reserva online.
          </p>
          <div className="mt-4 flex gap-2 text-xs">
            <span className="rounded-full border border-line px-3 py-1 text-neutral-300">
              Pix
            </span>
            <span className="rounded-full border border-line px-3 py-1 text-neutral-300">
              Dinheiro
            </span>
          </div>
        </div>

        <div>
          <h3 className={col}>Institucional</h3>
          <ul className="space-y-2 text-sm">
            <li><Link href="/" className={li}>Início</Link></li>
            <li><Link href="/categorias" className={li}>Categorias</Link></li>
            <li><Link href="/produtos" className={li}>Todos os produtos</Link></li>
            <li><Link href="/em-breve" className={li}>Em breve</Link></li>
            <li><Link href="/indicacoes" className={li}>Indique amigos e ganhe</Link></li>
          </ul>
        </div>

        <div>
          <h3 className={col}>Ajuda</h3>
          <ul className="space-y-2 text-sm">
            <li><Link href="/como-comprar" className={li}>Como comprar</Link></li>
            <li><Link href="/entrega-e-pagamento" className={li}>Entrega e pagamento</Link></li>
            <li><Link href="/termos" className={li}>Termos de uso</Link></li>
          </ul>
        </div>

        <div>
          <h3 className={col}>Contato</h3>
          <ul className="space-y-2 text-sm">
            {whatsapp ? (
              <li>
                <a
                  href={whatsappUrl(whatsapp)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${li} inline-flex items-center gap-2`}
                >
                  <MessageCircle size={16} /> Atendimento no WhatsApp
                </a>
              </li>
            ) : (
              <li className="text-neutral-500">Atendimento via WhatsApp</li>
            )}
            <li className="text-neutral-500">Frete grátis</li>
            <li className="text-neutral-500">Atendimento: {delivery.city}/{delivery.uf}</li>
          </ul>
        </div>
        <div className="mx-auto max-w-7xl px-4 pb-8">
          <PushSubscribe />
        </div>
      </div>

      <div className="border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-5 text-xs text-neutral-500 sm:flex-row">
          <p>Produto destinado a maiores de 18 anos.</p>
          <p className="flex items-center gap-1.5 text-neon">
            <ShieldCheck size={14} /> Compra segura
          </p>
        </div>
      </div>
    </footer>
  );
}
