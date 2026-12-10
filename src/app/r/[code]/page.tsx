import { notFound } from "next/navigation";
import Link from "next/link";
import { Gift } from "lucide-react";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { referralAccounts } from "@/db/schema";
import CaptureReferral from "@/components/referrals/CaptureReferral";

export const dynamic = "force-dynamic";
export default async function ReferralInvitePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(code)) notFound();
  const [account] = await db.select({ code: referralAccounts.code }).from(referralAccounts).where(eq(referralAccounts.code, code)).limit(1);
  if (!account) notFound();
  return <div className="mx-auto max-w-xl py-16 text-center sm:py-24"><span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-neon/30 bg-neon/10 text-neon"><Gift size={30} /></span><h1 className="mt-6 text-3xl font-bold">Você recebeu um convite!</h1><p className="mx-auto mt-3 max-w-md text-sm leading-6 text-neutral-400">Conheça nossa loja e faça sua primeira compra. Seu amigo está participando do Clube de Indicações e pode desbloquear presentes quando novos clientes concluem pedidos.</p><CaptureReferral code={code} /><Link className="btn mt-6 min-h-12 w-full sm:w-auto" href="/produtos">Conhecer a loja</Link><p className="mt-6 text-xs text-neutral-600">O progresso do seu amigo só conta depois da confirmação da sua primeira compra.</p></div>;
}
