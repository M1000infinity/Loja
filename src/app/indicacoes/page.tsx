import type { Metadata } from "next";
import Breadcrumb from "@/components/ui/Breadcrumb";
import ReferralHub from "@/components/referrals/ReferralHub";
import { getReferralProgram } from "@/lib/referrals";
import { getSettings } from "@/lib/config";

export const metadata: Metadata = { title: "Indique amigos e ganhe presentes" };
export const dynamic = "force-dynamic";

export default async function IndicationsPage() {
  const [program, settings] = await Promise.all([getReferralProgram(), Promise.resolve(getSettings())]);
  return <><Breadcrumb items={[{ label: "Início", href: "/" }, { label: "Indique e ganhe" }]} /><div className="pt-6"><ReferralHub initialTiers={program.tiers} enabled={program.enabled} whatsapp={settings.whatsapp} demoMode={!process.env.DATABASE_URL} /></div></>;
}
