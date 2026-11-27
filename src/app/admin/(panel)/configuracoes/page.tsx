import { getSettings } from "@/lib/config";
import { formatBRL } from "@/lib/format";

export default function AdminSettings() {
  const s = getSettings();

  const rows: [string, string, string, boolean][] = [
    ["WHATSAPP_NUMBER", "WhatsApp da loja (com DDD, ex.: 5554999999999)", s.whatsapp ?? "não configurado", !!s.whatsapp],
    ["STORE_NAME", "Nome exibido no site", s.storeName, true],
    ["PIX_KEY", "Chave Pix exibida após a reserva", s.pixKey ? "configurada" : "não configurada", !!s.pixKey],
    ["DELIVERY_CITY", "Cidade do CEP de entrega", s.delivery.city, true],
    ["DELIVERY_FEE", "Taxa de entrega (R$)", s.delivery.feeCents ? formatBRL(s.delivery.feeCents) : "Grátis", true],
    ["DELIVERY_DAYS", "Prazo de entrega (dias)", String(s.delivery.days), true],
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Configurações</h1>
        <p className="text-sm text-neutral-500">
          Somente leitura. Defina as variáveis de ambiente do servidor e reinicie o app.
        </p>
      </div>

      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface text-neutral-400">
            <tr>
              <th className="p-3">Variável</th>
              <th className="p-3">Descrição</th>
              <th className="p-3">Valor atual</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([key, desc, value, ok]) => (
              <tr key={key} className="border-t border-line">
                <td className="p-3 font-mono text-xs">{key}</td>
                <td className="p-3 text-neutral-400">{desc}</td>
                <td className={`p-3 ${ok ? "text-neon" : "text-amber-400"}`}>{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rounded-xl border border-line bg-surface p-5 text-sm text-neutral-400">
        <p className="mb-1 font-semibold text-white">Entrega (fixa)</p>
        CEP {s.delivery.cepFormatted} · {s.delivery.city}/{s.delivery.uf}. O cliente não
        consegue alterar esses campos, e não há retirada no local.
      </div>
    </div>
  );
}
