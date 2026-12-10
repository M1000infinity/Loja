import { desc } from "drizzle-orm";
import { Bell, BellRing, CircleAlert, Send } from "lucide-react";
import { db } from "@/db";
import { pushCampaigns, pushSubscriptions } from "@/db/schema";
import { requireOwner } from "@/lib/auth";
import { getCsrfToken } from "@/lib/csrf";
import { formatDateTime } from "@/lib/format";
import { pushConfiguration } from "@/lib/push";

export const dynamic = "force-dynamic";
export default async function AdminBroadcasts({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  await requireOwner();
  const [{ error, ok }, csrf, config, subscribers, history] = await Promise.all([
    searchParams,
    getCsrfToken(),
    Promise.resolve(pushConfiguration()),
    db.select({ endpoint: pushSubscriptions.endpoint }).from(pushSubscriptions),
    db.select().from(pushCampaigns).orderBy(desc(pushCampaigns.createdAt)).limit(20),
  ]);
  return <div className="space-y-7">
    <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[.2em] text-neon"><BellRing size={15} /> Comunicação</p><h1 className="mt-2 text-3xl font-bold">Notificações gerais</h1><p className="mt-2 max-w-2xl text-sm leading-relaxed text-neutral-400">Escreva um aviso que chega ao aparelho de todos os clientes que ativaram as notificações da loja. É necessário o consentimento de cada pessoa.</p></div><div className="rounded-2xl border border-line bg-surface px-5 py-4"><p className="text-xs text-neutral-500">Inscritos</p><p className="mt-1 text-3xl font-bold text-neon">{subscribers.length}</p></div></header>
    {error && <p role="alert" className="rounded-xl border border-red-400/20 bg-red-400/5 p-3 text-sm text-red-300">{error}</p>}{ok && <p role="status" className="rounded-xl border border-emerald-400/20 bg-emerald-400/5 p-3 text-sm text-emerald-300">{ok}</p>}
    {!config.ready ? <section className="rounded-2xl border border-amber-400/25 bg-amber-400/5 p-5 sm:p-7"><p className="flex items-center gap-2 font-semibold text-amber-100"><CircleAlert size={18} /> Falta configurar o envio push</p><p className="mt-2 text-sm leading-relaxed text-neutral-300">Gere um par de chaves VAPID e adicione as três variáveis abaixo no ambiente da hospedagem. São segredos do servidor: não publique a chave privada no código nem no GitHub.</p><pre className="mt-4 overflow-x-auto rounded-xl border border-line bg-black/30 p-4 text-xs leading-relaxed text-neutral-200">{`node -e "console.log(require('web-push').generateVAPIDKeys())"`}</pre><ul className="mt-4 space-y-2 text-sm text-neutral-300"><li><code className="text-neon">PUSH_VAPID_PUBLIC_KEY</code> — campo publicKey gerado (pode ser compartilhado com o navegador)</li><li><code className="text-neon">PUSH_VAPID_PRIVATE_KEY</code> — campo privateKey gerado (secreto, somente servidor)</li><li><code className="text-neon">PUSH_VAPID_SUBJECT</code> — seu contato, por exemplo <code>mailto:contato@sualoja.com.br</code></li></ul><p className="mt-4 text-xs leading-relaxed text-neutral-500">Depois de configurar, reinicie/republique o site. Notificações de navegador exigem HTTPS (localhost serve para desenvolvimento); no iPhone/iPad é necessário adicionar o site à Tela de Início e permitir notificações.</p></section> : <form method="post" action="/api/admin/notificacoes" className="space-y-4 rounded-2xl border border-line bg-surface p-5 sm:p-7">
      <input type="hidden" name="csrf" value={csrf} />
      <div><h2 className="font-display text-xl font-semibold">Preparar um aviso</h2><p className="mt-1 text-xs text-neutral-500">O envio vai para {subscribers.length} inscrição(ões). Só será disparado quando você tocar no botão abaixo.</p></div>
      <label className="block text-sm"><span className="mb-1 block text-neutral-400">Título <span className="text-neutral-600">(até 60 caracteres)</span></span><input className="input" name="title" required minLength={2} maxLength={60} placeholder="Ex.: Novidades chegaram à loja" /></label>
      <label className="block text-sm"><span className="mb-1 block text-neutral-400">Mensagem <span className="text-neutral-600">(até 180 caracteres)</span></span><textarea className="input" name="body" rows={3} required minLength={4} maxLength={180} placeholder="Conte em poucas palavras o que há de novo." /></label>
      <label className="block text-sm"><span className="mb-1 block text-neutral-400">Página para abrir ao tocar <span className="text-neutral-600">(caminho interno)</span></span><input className="input" name="url" maxLength={300} defaultValue="/produtos" placeholder="/produtos" /><small className="mt-1 block text-neutral-600">Use um caminho da loja, como /produtos, /indicacoes ou /categoria/novidades.</small></label>
      <div className="flex flex-wrap items-center gap-3"><button className="btn min-h-12" disabled={!subscribers.length}><Send size={16} /> Enviar para inscritos</button>{!subscribers.length && <span className="text-xs text-amber-200">Ainda não há inscritos; peça aos clientes para ativar no rodapé da loja.</span>}</div>
    </form>}
    <section className="space-y-3"><div><h2 className="font-display text-xl font-semibold">Envios recentes</h2><p className="text-xs text-neutral-500">“Entregues” significa aceitos pelo serviço push; o aparelho pode recebê-los mais tarde se estiver offline.</p></div><div className="overflow-x-auto rounded-2xl border border-line"><table className="w-full min-w-[680px] text-left text-sm"><thead className="bg-surface text-neutral-400"><tr><th className="p-3">Aviso</th><th className="p-3">Página</th><th className="p-3">Entregues</th><th className="p-3">Falhas</th><th className="p-3">Data</th></tr></thead><tbody>{history.map((campaign) => <tr key={campaign.id} className="border-t border-line"><td className="p-3"><p className="font-semibold">{campaign.title}</p><p className="mt-1 max-w-sm text-xs text-neutral-500">{campaign.body}</p></td><td className="p-3 font-mono text-xs text-neutral-400">{campaign.targetUrl}</td><td className="p-3 text-emerald-300">{campaign.sentCount}</td><td className="p-3 text-amber-300">{campaign.failedCount}</td><td className="p-3 text-xs text-neutral-500">{formatDateTime(campaign.createdAt)}</td></tr>)}{!history.length && <tr><td colSpan={5} className="p-5 text-neutral-500">Ainda não foram enviados avisos.</td></tr>}</tbody></table></div></section>
    <p className="flex items-start gap-2 text-xs leading-relaxed text-neutral-600"><Bell size={14} className="mt-0.5 shrink-0" /> O cliente só entra na lista ao tocar “Ativar notificações” e aceitar o aviso do próprio navegador. Não coletamos nome ou telefone para o push; os aparelhos podem cancelar a inscrição nas configurações do sistema.</p>
  </div>;
}
