import { getSettings } from "@/lib/config";

export default function AnnouncementBar() {
  const { delivery } = getSettings();
  return (
    <div className="border-b border-line bg-surface text-xs text-neutral-400">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-6 gap-y-1 px-4 py-2">
        <span>
          Pagamento via <b className="text-neon">Pix</b> ou{" "}
          <b className="text-neon">dinheiro</b>
        </span>
        <span className="hidden sm:inline">
          Entrega em {delivery.city}/{delivery.uf} · CEP {delivery.cepFormatted}
        </span>
      </div>
    </div>
  );
}
