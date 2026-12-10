"use client";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
type Tier = { id: string; title: string; invites: number; type: "coupon" | "product"; percent: number; productId: string; productLabel: string };
type Product = { id: string; name: string };
export default function ReferralProgramForm({ csrf, initial, products }: { csrf: string; initial: { enabled: boolean; tiers: Tier[] }; products: Product[] }) {
  const [enabled, setEnabled] = useState(initial.enabled);
  const [tiers, setTiers] = useState(initial.tiers);
  const [error, setError] = useState("");
  function update(index: number, values: Partial<Tier>) { setTiers((current) => current.map((tier, i) => i === index ? { ...tier, ...values } : tier)); }
  function add() { if (tiers.length >= 8) return; const index = tiers.length; setTiers((current) => [...current, { id: `bau-${Date.now()}`, title: `Baú ${index + 1}`, invites: (current.at(-1)?.invites ?? 0) + 3, type: "coupon", percent: 5, productId: "", productLabel: "" }]); }
  function remove(index: number) { setTiers((current) => current.filter((_, i) => i !== index)); }
  function submit(event: React.FormEvent<HTMLFormElement>) {
    const ids = new Set<string>();
    for (let i = 0; i < tiers.length; i++) {
      const item = tiers[i]!;
      const slug = item.title.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `bau-${i}`;
      if (ids.has(slug)) { event.preventDefault(); setError("Dê um nome diferente para cada baú."); return; }
      ids.add(slug);
      if (!Number.isInteger(Number(item.invites)) || Number(item.invites) < 1 || (i > 0 && Number(item.invites) <= Number(tiers[i - 1]!.invites))) { event.preventDefault(); setError("A quantidade de convites deve crescer a cada baú."); return; }
      if (item.type === "product" && !item.productId) { event.preventDefault(); setError(`Escolha o produto do prêmio “${item.title}”.`); return; }
    }
    setError("");
  }
  return <form method="post" action="/api/admin/indicacoes" onSubmit={submit} className="space-y-5 rounded-2xl border border-line bg-surface p-5 sm:p-7">
    <input type="hidden" name="csrf" value={csrf} /><input type="hidden" name="tiers" value={JSON.stringify(tiers)} />
    <label className="flex min-h-12 items-center gap-3"><input name="enabled" type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="h-5 w-5 accent-amber-500" /><span><b className="block text-sm">Programa ativo</b><small className="text-neutral-500">Pausar impede novos links, sem apagar progresso existente.</small></span></label>
    <div className="space-y-3">{tiers.map((tier, index) => <div key={tier.id} className="grid gap-3 rounded-xl border border-line bg-background/60 p-4 md:grid-cols-12 md:items-end">
      <label className="text-sm md:col-span-3"><span className="mb-1 block text-neutral-400">Nome do baú</span><input className="input" value={tier.title} onChange={(e) => update(index, { title: e.target.value })} maxLength={45} required /></label>
      <label className="text-sm md:col-span-2"><span className="mb-1 block text-neutral-400">Amigos confirmados</span><input className="input" type="number" min={1} max={1000} value={tier.invites} onChange={(e) => update(index, { invites: Number(e.target.value) })} required /></label>
      <label className="text-sm md:col-span-3"><span className="mb-1 block text-neutral-400">Presente</span><select className="input" value={tier.type} onChange={(e) => update(index, { type: e.target.value as Tier["type"] })}><option value="coupon">Cupom de desconto</option><option value="product">Produto exclusivo</option></select></label>
      {tier.type === "coupon" ? <label className="text-sm md:col-span-2"><span className="mb-1 block text-neutral-400">Desconto</span><select className="input" value={tier.percent} onChange={(e) => update(index, { percent: Number(e.target.value) })}>{[5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map((pct) => <option key={pct} value={pct}>{pct}%</option>)}</select></label> : <label className="text-sm md:col-span-4"><span className="mb-1 block text-neutral-400">Produto do prêmio</span><select className="input" value={tier.productId} onChange={(e) => update(index, { productId: e.target.value, productLabel: products.find((p) => p.id === e.target.value)?.name ?? "" })}><option value="">Escolha produto</option>{products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}</select>{products.length === 0 && <small className="text-amber-300">Cadastre um produto primeiro.</small>}</label>}
      <button type="button" onClick={() => remove(index)} aria-label={`Remover ${tier.title}`} className="flex min-h-11 items-center justify-center rounded-xl border border-line px-3 text-red-300 hover:border-red-400/40 md:col-span-1"><Trash2 size={16} /></button>
    </div>)}</div>
    {tiers.length < 8 && <button type="button" onClick={add} className="btn btn-ghost min-h-11"><Plus size={16} />Adicionar outro baú</button>}
    {error && <p role="alert" className="rounded-lg border border-red-400/20 p-3 text-sm text-red-300">{error}</p>}
    <div className="rounded-xl border border-amber-400/20 bg-amber-400/5 p-4 text-sm leading-relaxed text-neutral-300">Uma compra conta quando o pagamento Pix confirma ou quando você marca a venda como <b>Confirmada</b>. Cada amigo novo conta uma vez; telefone repetido, cliente antigo, indicação própria ou pedido cancelado não libera baú. Cupons têm 1 uso. Prêmio em produto fica registrado para você combinar a entrega.</div>
    <button className="btn min-h-12">Salvar programa</button>
  </form>;
}
