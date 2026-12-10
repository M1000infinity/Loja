import { getSettings } from "@/lib/config";
import {
  asaasEnvironment,
  isAsaasConfigured,
  isAsaasWebhookConfigured,
  testAsaasConnection,
} from "@/lib/asaas";
import { requireOwner } from "@/lib/auth";
import { db } from "@/db";
import { appSettings } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getCsrfToken } from "@/lib/csrf";
import PwaIconForm from "@/components/admin/PwaIconForm";

export default async function AdminSettings({ searchParams }: { searchParams: Promise<{ icon?: string }> }) {
  await requireOwner();
  const { icon } = await searchParams;
  const [pwaIcon] = await db.select().from(appSettings).where(eq(appSettings.key, "pwa_icon_url")).limit(1);
  const csrf = await getCsrfToken();
  const s = getSettings();
  const connection = await testAsaasConnection();

  const rows: [string, string, string, boolean][] = [
    ["SESSION_SECRET", "Assinatura das sessões (32+ caracteres)", process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 32 ? "configurado" : "fraco/ausente", (process.env.SESSION_SECRET?.length ?? 0) >= 32],
    ["ADMIN_EMAIL", "E-mail do admin principal", process.env.ADMIN_EMAIL ? "configurado" : "ausente", !!process.env.ADMIN_EMAIL],
    ["ADMIN_PASSWORD", "Senha do admin (somente servidor)", (process.env.ADMIN_PASSWORD?.length ?? 0) >= 12 ? "forte" : "fraca/ausente (mín. 12)", (process.env.ADMIN_PASSWORD?.length ?? 0) >= 12],
    ["STAFF_EMAIL", "Único acesso da equipe", process.env.STAFF_EMAIL ? "configurado" : "sem equipe", true],
    ["SETUP_TOKEN", "Token do /api/setup em produção", (process.env.SETUP_TOKEN?.length ?? 0) >= 32 ? "configurado" : "não configurado", (process.env.SETUP_TOKEN?.length ?? 0) >= 32],
    ["WHATSAPP_NUMBER", "WhatsApp da loja (com DDD, ex.: 5554999999999)", s.whatsapp ?? "não configurado", !!s.whatsapp],
    ["STORE_NAME", "Nome exibido no site", s.storeName, true],
    ["PIX_KEY", "Legado: não é exibido na loja", process.env.PIX_KEY ? "configurada (sem uso público)" : "não configurada", true],
    ["ASAAS_API_KEY", "API do Asaas (Pix automático)", isAsaasConfigured() ? `configurada (${asaasEnvironment()})` : "não configurada", isAsaasConfigured()],
    ["ASAAS_WEBHOOK_TOKEN", "Token de autenticação do webhook", isAsaasWebhookConfigured() ? "configurado" : "ausente/fraco", isAsaasWebhookConfigured()],
    ["PIX AUTOMÁTICO", "Checkout seguro do Asaas + webhook", isAsaasConfigured() && isAsaasWebhookConfigured() ? "configurado" : "usando Pix manual", isAsaasConfigured() && isAsaasWebhookConfigured()],
    ["CONEXÃO ASAAS", "Teste real da API, sem exibir a chave", connection.ok ? "API respondeu" : `Falha: ${connection.message}`, connection.ok],
    ["DELIVERY_CITY", "Cidade/região de atendimento", s.delivery.city, true],
    ["DELIVERY_CEP", "CEP da entrega padrão", s.delivery.cepFormatted, true],
    ["FRETE", "Política atual", "Grátis", true],
    ["DELIVERY_DAYS", "Prazo estimado da entrega padrão (dias)", String(s.delivery.days), true],
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Configurações</h1>
        <p className="text-sm text-neutral-500">
          Somente leitura. Defina as variáveis de ambiente do servidor e reinicie o app.
        </p>
      </div>

      {icon === "updated" && <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 text-sm text-emerald-300">Ícone do aplicativo atualizado.</p>}
      <PwaIconForm csrf={csrf} initial={pwaIcon?.value ?? ""} />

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
        <p className="mb-1 font-semibold text-white">Diagnóstico do pagamento</p>
        <p>
          Ambiente: <span className="text-neutral-200">{connection.environment}</span>
          {connection.baseUrl ? ` · API: ${connection.baseUrl}` : ""}
        </p>
        <p className={connection.ok ? "mt-1 text-neon" : "mt-1 text-red-400"}>
          {connection.message}
        </p>
        <p className="mt-2 text-xs">
          Se a chave estiver em outro ambiente, o resultado será HTTP 401.
          Chaves de Produção começam com <code>$aact_prod_</code>; Sandbox com
          <code> $aact_hmlg_</code>. A chave não é mostrada nesta tela.
        </p>
      </div>

      <div className="rounded-xl border border-line bg-surface p-5 text-sm text-neutral-400">
        <p className="mb-1 font-semibold text-white">Duas formas de entrega</p>
        O cliente escolhe a <strong>entrega padrão</strong> (com endereço) ou
        <strong> combinar outra forma</strong>, em que ele fala com a loja pelo
        WhatsApp depois do pagamento. O frete é grátis. A loja não pede
        CPF/CNPJ e nenhuma chave Pix é exibida. No Pix automático, o pagamento
        é feito diretamente no Asaas.
      </div>
    </div>
  );
}
