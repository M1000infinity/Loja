import Link from "next/link";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { products, referralConversions, referralRewards } from "@/db/schema";
import { requireOwner } from "@/lib/auth";
import { getCsrfToken } from "@/lib/csrf";
import { getReferralProgram } from "@/lib/referrals";
import ReferralProgramForm from "@/components/admin/ReferralProgramForm";

export const dynamic = "force-dynamic";
export default async function AdminReferrals({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  await requireOwner();
  const [{ error, ok }, csrf, program, productList, conversionCounts, rewardCounts] = await Promise.all([
    searchParams, getCsrfToken(), getReferralProgram(),
    db.select({ id: products.id, name: products.name }).from(products).where(eq(products.isActive, true)).orderBy(products.name),
    db.select({ total: sql<number>`count(*)::int`, qualified: sql<number>`count(*) filter (where ${referralConversions.status} = 'qualified')::int`, pending: sql<number>`count(*) filter (where ${referralConversions.status} = 'pending')::int` }).from(referralConversions),
    db.select({ total: sql<number>`count(*)::int` }).from(referralRewards),
  ]);
  const c = conversionCounts[0];
  return <div className="space-y-7">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-bold">Clube de indicações</h1><p className="mt-1 max-w-2xl text-sm text-neutral-500">Configure baús, descontos e produtos-presente. Veja o programa público funcionando antes de divulgar.</p></div><Link href="/indicacoes" target="_blank" className="btn btn-ghost min-h-11">Ver página da loja ↗</Link></div>
    {error && <p role="alert" className="rounded-lg border border-red-400/20 p-3 text-sm text-red-300">{error}</p>}{ok && <p role="status" className="rounded-lg border border-emerald-400/20 p-3 text-sm text-emerald-300">{ok}</p>}
    <div className="grid gap-3 sm:grid-cols-3">{[["Indicações registradas", Number(c?.total ?? 0)], ["Compras confirmadas", Number(c?.qualified ?? 0)], ["Prêmios liberados", Number(rewardCounts[0]?.total ?? 0)]].map(([label, value]) => <div key={String(label)} className="rounded-xl border border-line bg-surface p-4"><p className="text-xs text-neutral-500">{label}</p><p className="mt-1 text-2xl font-bold text-neon">{value}</p></div>)}</div>
    <ReferralProgramForm csrf={csrf} initial={program} products={productList} />
    <p className="text-xs text-neutral-600">Aguardando confirmação: {Number(c?.pending ?? 0)}. A pessoa só vê os números gerais do próprio link, sem dados pessoais dos amigos.</p>
  </div>;
}
