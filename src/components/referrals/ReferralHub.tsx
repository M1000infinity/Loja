"use client";

import { useEffect, useMemo, useState } from "react";
import { Gift, Copy, Share2, Sparkles, Users, ShieldCheck, LoaderCircle, Check } from "lucide-react";
import TreasureChest from "@/components/referrals/TreasureChest";
type Tier = { id: string; title: string; invites: number; type: "coupon" | "product"; percent: number; productLabel?: string };
type Dashboard = { qualified: number; pending: number; referrals: { status: string; createdAt: string | null }[]; rewards: { tierId: string; rewardType: string; rewardValue: string; createdAt: string | null }[]; tiers: Tier[] };
const ACCOUNT_KEY = "loja-referral-account-v1";
const ATTR_KEY = "loja-referral-attribution-v1";

export default function ReferralHub({ initialTiers, enabled, whatsapp, demoMode = false }: { initialTiers: Tier[]; enabled: boolean; whatsapp: string | null; demoMode?: boolean }) {
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const tiers = dashboard?.tiers?.length ? dashboard.tiers : initialTiers;
  const nextTier = useMemo(() => tiers.find((tier) => dashboard && dashboard.qualified < tier.invites), [dashboard, tiers]);
  const progress = nextTier && dashboard ? Math.min(100, Math.round((dashboard.qualified / nextTier.invites) * 100)) : 100;

  async function refresh(accountCode: string) {
    const response = await fetch(`/api/indicacoes?code=${encodeURIComponent(accountCode)}`, { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Não foi possível carregar seu painel.");
    setCode(accountCode);
    setDashboard(data.dashboard);
    try { localStorage.setItem(ACCOUNT_KEY, accountCode); } catch { /* local storage opcional */ }
  }
  useEffect(() => {
    try {
      const referral = new URLSearchParams(window.location.search).get("ref");
      if (referral && /^[0-9a-f-]{36}$/i.test(referral)) localStorage.setItem(ATTR_KEY, referral);
      const saved = localStorage.getItem(ACCOUNT_KEY);
      if (saved && /^[0-9a-f-]{36}$/i.test(saved)) window.setTimeout(() => { void refresh(saved).catch(() => localStorage.removeItem(ACCOUNT_KEY)); }, 0);
    } catch { /* private mode */ }
  }, []);

  async function createAccount(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setSuccess("");
    try {
      const response = await fetch("/api/indicacoes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phone }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível criar seu link.");
      await refresh(data.code);
      setSuccess("Seu link e painel de indicações estão prontos!");
    } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  }
  const inviteUrl = code && typeof window !== "undefined" ? `${window.location.origin}/r/${code}` : "";
  async function copyLink() {
    try { await navigator.clipboard.writeText(inviteUrl); setCopied(true); window.setTimeout(() => setCopied(false), 1800); }
    catch { setError("Não foi possível copiar. Selecione e copie o link abaixo."); }
  }
  async function shareLink() {
    if (navigator.share) { try { await navigator.share({ title: "Um convite especial para você", text: "Conheça a loja e faça seu pedido pelo meu link!", url: inviteUrl }); } catch { /* cancelado pelo usuário */ } }
    else await copyLink();
  }

  if (!enabled) return <div className="rounded-3xl border border-line bg-surface p-8 text-center"><Gift className="mx-auto text-neon" size={36} /><h2 className="mt-4 text-xl font-bold">O programa está pausado</h2><p className="mt-2 text-sm text-neutral-400">Volte em breve para participar.</p></div>;

  return (
    <div className="space-y-12 pb-16">
      {demoMode && <p className="rounded-xl border border-amber-400/25 bg-amber-400/5 p-4 text-sm leading-relaxed text-amber-100">Prévia visual: o PostgreSQL ainda não está conectado neste workspace. Os níveis estão prontos para você revisar; cadastro de links, contagem de compras e prêmios reais ficam ativos depois de conectar o banco.</p>}
      <section className="relative overflow-hidden rounded-[2rem] border border-neon/30 bg-[radial-gradient(ellipse_at_top_right,rgba(216,162,74,.22),transparent_55%),linear-gradient(145deg,#1a1510,#0b0a09)] px-6 py-10 sm:px-10 sm:py-14">
        <div className="pointer-events-none absolute -right-5 top-7 hidden w-56 opacity-90 drop-shadow-[0_24px_45px_rgba(216,162,74,.22)] sm:block"><TreasureChest tone="gold" opened className="w-full chest-hero-float" /></div>
        <p className="inline-flex items-center gap-2 rounded-full border border-neon/30 bg-neon/10 px-3 py-1 text-xs font-semibold uppercase tracking-[.2em] text-neon"><Sparkles size={14} /> Clube de indicações</p>
        <h1 className="mt-5 max-w-2xl text-4xl font-bold leading-tight sm:text-5xl">Compartilhe a loja.<br /><span className="text-neon">Destranque seus baús.</span></h1>
        <p className="mt-4 max-w-xl text-sm leading-7 text-neutral-300 sm:text-base">Convide amigos para conhecer a loja. Quando um amigo novo concluir e tiver a primeira compra confirmada, sua barra avança e você abre recompensas exclusivas.</p>
        <div className="mt-7 flex flex-wrap gap-3 text-xs text-neutral-300"><span className="rounded-full border border-line bg-black/20 px-3 py-2">✓ Só contam novos clientes</span><span className="rounded-full border border-line bg-black/20 px-3 py-2">✓ Compra confirmada, sem contar cliques</span><span className="rounded-full border border-line bg-black/20 px-3 py-2">✓ Um prêmio por baú</span></div>
      </section>

      <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-label="Níveis de recompensa">
        {tiers.map((tier, index) => {
          const unlocked = dashboard ? dashboard.qualified >= tier.invites : false;
          const tones = ["bronze", "silver", "gold", "jewel"] as const;
          return <article key={tier.id} data-reveal="scale" className={`chest-card group relative isolate overflow-hidden rounded-[1.6rem] border p-5 sm:p-6 ${unlocked ? "border-neon/60 bg-neon/[.08]" : "border-line bg-surface"}`}>
            <div className="pointer-events-none absolute -right-10 -top-12 -z-10 h-44 w-44 rounded-full bg-neon/10 blur-3xl transition duration-700 group-hover:bg-neon/20" />
            <div className="flex items-center justify-between gap-3"><span className={`text-[10px] font-bold uppercase tracking-[.22em] ${unlocked ? "text-emerald-300" : "text-neutral-500"}`}>Nível {String(index + 1).padStart(2, "0")}</span><span className={`rounded-full border px-3 py-1.5 text-[11px] font-bold ${unlocked ? "border-emerald-300/30 bg-emerald-300/10 text-emerald-200" : "border-white/10 bg-black/20 text-neutral-300"}`}>{tier.invites} amigos</span></div>
            <div className="my-2 flex h-36 items-center justify-center"><TreasureChest tone={tones[index % tones.length]!} opened={unlocked} className={`h-36 w-40 transition-transform duration-500 group-hover:-translate-y-2 ${unlocked ? "chest-unlocked" : "chest-locked"}`} /></div>
            <h2 className="font-display text-xl font-semibold tracking-tight">{tier.title}</h2>
            <p className="mt-1 text-sm text-neutral-400">{tier.type === "product" ? tier.productLabel || "Presente exclusivo" : `Cupom de ${tier.percent}%`}</p>
            <div className="mt-5 flex items-center justify-between border-t border-white/5 pt-4"><p className={`text-xs font-semibold ${unlocked ? "text-emerald-300" : "text-neutral-500"}`}>{unlocked ? "Baú conquistado!" : "Compras confirmadas"}</p><Sparkles size={16} className={unlocked ? "text-neon" : "text-neutral-700"} /></div>
          </article>;
        })}
      </section>

      <section className="grid gap-8 lg:grid-cols-[.9fr_1.1fr]">
        <div className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
          <h2 className="font-display text-2xl font-bold">Seu link pessoal</h2>
          <p className="mt-2 text-sm leading-relaxed text-neutral-400">Informe seu WhatsApp para gerar seu link de convite. Ele identifica suas indicações sem exibir seus dados para quem receber o link.</p>
          {!code ? <form onSubmit={createAccount} className="mt-5 space-y-3"><label className="block text-sm"><span className="mb-1 block text-neutral-400">WhatsApp com DDD</span><input className="input" type="tel" inputMode="tel" autoComplete="tel" placeholder="(51) 99999-9999" value={phone} onChange={(event) => setPhone(event.target.value)} required minLength={10} /></label><button className="btn min-h-12 w-full" disabled={busy || demoMode}>{busy ? <><LoaderCircle className="animate-spin" size={17} /> Criando...</> : demoMode ? "Ative com PostgreSQL" : <><Gift size={17} /> Criar meu link de indicação</>}</button></form> : <div className="mt-5 space-y-3"><div className="rounded-xl border border-line bg-background p-3"><p className="text-[11px] uppercase tracking-wider text-neutral-500">Seu link</p><p className="mt-1 break-all font-mono text-sm text-neutral-200">{inviteUrl}</p></div><div className="grid grid-cols-2 gap-2"><button className="btn min-h-12" onClick={shareLink}><Share2 size={16} /> Compartilhar</button><button className="btn btn-ghost min-h-12" onClick={copyLink}>{copied ? <Check size={16} /> : <Copy size={16} />}{copied ? "Copiado" : "Copiar link"}</button></div></div>}
          {error && <p role="alert" className="mt-3 rounded-lg border border-red-400/20 bg-red-400/5 p-3 text-sm text-red-300">{error}</p>}{success && <p role="status" className="mt-3 text-sm text-emerald-300">{success}</p>}
          <p className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-neutral-500"><ShieldCheck className="mt-0.5 shrink-0" size={15} />Só guardamos uma identificação criptográfica do WhatsApp para evitar autocadastros; o número não aparece no painel público.</p>
        </div>

        <div className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
          <div className="flex items-center justify-between gap-3"><div><p className="text-xs uppercase tracking-[.18em] text-neutral-500">Seu progresso</p><h2 className="mt-1 font-display text-2xl font-bold">{dashboard ? `${dashboard.qualified} amigo${dashboard.qualified === 1 ? "" : "s"} confirmado${dashboard.qualified === 1 ? "" : "s"}` : "Comece sua jornada"}</h2></div><span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-line bg-background text-neon"><Users size={22} /></span></div>
          <div className="mt-6 h-3 overflow-hidden rounded-full bg-background"><div className="h-full rounded-full bg-gradient-to-r from-neon to-emerald-300 transition-all" style={{ width: `${dashboard ? progress : 0}%` }} /></div>
          <p className="mt-2 text-xs text-neutral-500">{dashboard ? nextTier ? `Faltam ${Math.max(0, nextTier.invites - dashboard.qualified)} para ${nextTier.title}.` : "Você abriu todos os baús disponíveis!" : "O progresso aparece depois que criar seu link."}{dashboard?.pending ? ` ${dashboard.pending} compra(s) aguardando confirmação.` : ""}</p>
          <div className="mt-6 space-y-3"><h3 className="text-sm font-semibold">Recompensas conquistadas</h3>{dashboard?.rewards.length ? dashboard.rewards.map((reward) => <div key={reward.tierId} className="flex items-center gap-3 rounded-xl border border-emerald-400/20 bg-emerald-400/5 p-3"><span className="text-xl">{reward.rewardType === "coupon" ? "🎟️" : "🎁"}</span><div className="min-w-0 flex-1"><p className="text-sm font-semibold text-emerald-200">{reward.rewardType === "coupon" ? `Cupom ${reward.rewardValue}` : reward.rewardValue}</p><p className="text-xs text-neutral-500">{reward.rewardType === "coupon" ? "Use no checkout — válido uma vez." : "Presente exclusivo reservado. Fale com a loja para combinar a entrega."}</p></div>{reward.rewardType === "product" && whatsapp && <a className="btn min-h-11 !px-3 !py-2 text-xs !bg-[#25d366] !text-white" href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(`Olá! Desbloqueei o prêmio ${reward.rewardValue} pelo Clube de Indicações. Quero combinar a retirada/entrega.`)}`} target="_blank" rel="noopener noreferrer">Resgatar</a>}</div>) : <p className="rounded-xl border border-dashed border-line p-4 text-sm text-neutral-500">Seus presentes aparecem aqui quando os baús forem abertos.</p>}</div>
        </div>
      </section>
      <p className="text-center text-xs leading-relaxed text-neutral-600">Uma indicação é validada após a primeira compra de um cliente novo ser confirmada pela loja ou pelo pagamento Pix. Pedidos cancelados, seus próprios pedidos e números já cadastrados não geram progresso. Prêmios não são cumulativos dentro do mesmo baú.</p>
    </div>
  );
}
