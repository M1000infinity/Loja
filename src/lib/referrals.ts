import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { and, eq, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { appSettings, coupons, products, referralAccounts, referralConversions, referralRewards, reservations } from "@/db/schema";
import { sessionSecret } from "@/lib/session";

export type ReferralTier = {
  id: string;
  title: string;
  invites: number;
  type: "coupon" | "product";
  percent: number;
  productId: string;
  productLabel: string;
};

export const DEFAULT_REFERRAL_TIERS: ReferralTier[] = [
  { id: "bronze", title: "Baú de Bronze", invites: 3, type: "coupon", percent: 5, productId: "", productLabel: "" },
  { id: "silver", title: "Baú de Prata", invites: 5, type: "coupon", percent: 10, productId: "", productLabel: "" },
  { id: "gold", title: "Baú de Ouro", invites: 10, type: "product", percent: 15, productId: "", productLabel: "" },
];

function contactHash(phone: string) {
  return createHmac("sha256", sessionSecret()).update(`referral-contact|${phone.replace(/\D/g, "")}`).digest("hex");
}

export async function getReferralProgram() {
  // Mantém a página pública de apresentação visualizável em ambiente local sem
  // banco; cadastro, convites e recompensas continuam exigindo PostgreSQL.
  if (!process.env.DATABASE_URL) return { enabled: true, tiers: DEFAULT_REFERRAL_TIERS };
  const [setting] = await db.select({ value: appSettings.value }).from(appSettings).where(eq(appSettings.key, "referral_program_json")).limit(1);
  if (!setting) return { enabled: true, tiers: DEFAULT_REFERRAL_TIERS };
  try {
    const value = JSON.parse(setting.value);
    const tiers: ReferralTier[] = Array.isArray(value.tiers) ? value.tiers : DEFAULT_REFERRAL_TIERS;
    return { enabled: value.enabled !== false, tiers };
  } catch {
    return { enabled: true, tiers: DEFAULT_REFERRAL_TIERS };
  }
}

export async function createOrFindReferralAccount(phone: string) {
  const hash = contactHash(phone);
  const [found] = await db.select({ code: referralAccounts.code }).from(referralAccounts).where(eq(referralAccounts.contactHash, hash)).limit(1);
  if (found) return found.code;
  const code = randomUUID();
  const [created] = await db.insert(referralAccounts).values({ code, contactHash: hash }).onConflictDoNothing().returning({ code: referralAccounts.code });
  if (created) return created.code;
  const [raced] = await db.select({ code: referralAccounts.code }).from(referralAccounts).where(eq(referralAccounts.contactHash, hash)).limit(1);
  return raced?.code ?? null;
}

export async function attachReferralToReservation(input: { code: string; phone: string; reservationId: string }) {
  const normalizedPhone = input.phone.replace(/\D/g, "");
  if (normalizedPhone.length < 10 || normalizedPhone.length > 13) return false;
  const program = await getReferralProgram();
  if (!program.enabled) return false;
  const [account] = await db.select().from(referralAccounts).where(eq(referralAccounts.code, input.code)).limit(1);
  if (!account || account.contactHash === contactHash(normalizedPhone)) return false;
  const [previousOrder] = await db.select({ id: reservations.id }).from(reservations).where(and(eq(reservations.buyerWhatsapp, normalizedPhone), ne(reservations.id, input.reservationId))).limit(1);
  if (previousOrder) return false;
  await db.insert(referralConversions).values({ referralCode: account.code, reservationId: input.reservationId, buyerHash: contactHash(normalizedPhone) }).onConflictDoNothing();
  return true;
}

function rewardCouponCode() {
  return `BAU${randomBytes(5).toString("hex").toUpperCase()}`;
}

/** Conta conversões somente após pagamento confirmado ou venda confirmada pelo admin. */
export async function qualifyReferralForReservation(reservationId: string) {
  const program = await getReferralProgram();
  if (!program.enabled) return;
  const [conversion] = await db.select().from(referralConversions).where(eq(referralConversions.reservationId, reservationId)).limit(1);
  if (!conversion || conversion.status === "qualified") return;
  await db.update(referralConversions).set({ status: "qualified", qualifiedAt: new Date() }).where(and(eq(referralConversions.id, conversion.id), eq(referralConversions.status, "pending")));
  const [result] = await db.select({ count: sql<number>`count(*)::int` }).from(referralConversions).where(and(eq(referralConversions.referralCode, conversion.referralCode), eq(referralConversions.status, "qualified")));
  const qualified = Number(result?.count ?? 0);
  for (const tier of [...program.tiers].sort((a, b) => a.invites - b.invites)) {
    if (!Number.isInteger(tier.invites) || tier.invites < 1 || qualified < tier.invites) continue;
    const [already] = await db.select({ id: referralRewards.id }).from(referralRewards).where(and(eq(referralRewards.referralCode, conversion.referralCode), eq(referralRewards.tierId, tier.id))).limit(1);
    if (already) continue;
    if (tier.type === "product") {
      const [prize] = tier.productId ? await db.select({ id: products.id, name: products.name }).from(products).where(and(eq(products.id, tier.productId), eq(products.isActive, true))).limit(1) : [];
      const label = prize?.name ?? tier.productLabel?.trim() ?? "Presente exclusivo da loja";
      await db.insert(referralRewards).values({ referralCode: conversion.referralCode, tierId: tier.id, rewardType: "product", rewardValue: label }).onConflictDoNothing();
      continue;
    }
    const percent = Math.max(5, Math.min(15, Math.round(tier.percent || 5)));
    await db.transaction(async (tx) => {
      const [existing] = await tx.select({ id: referralRewards.id }).from(referralRewards).where(and(eq(referralRewards.referralCode, conversion.referralCode), eq(referralRewards.tierId, tier.id))).limit(1);
      if (existing) return;
      let code = rewardCouponCode();
      for (let i = 0; i < 4; i++) {
        const [collision] = await tx.select({ id: coupons.id }).from(coupons).where(eq(coupons.code, code)).limit(1);
        if (!collision) break;
        code = rewardCouponCode();
      }
      const [coupon] = await tx.insert(coupons).values({ code, description: `${percent}% de desconto — recompensa de indicação`, discountType: "percent", discountValue: percent, maxUses: 1, isActive: true }).returning({ id: coupons.id });
      const [reward] = await tx.insert(referralRewards).values({ referralCode: conversion.referralCode, tierId: tier.id, rewardType: "coupon", rewardValue: code, couponId: coupon!.id }).onConflictDoNothing().returning({ id: referralRewards.id });
      if (!reward && coupon) await tx.delete(coupons).where(eq(coupons.id, coupon.id));
    });
  }
}

export async function getReferralDashboard(code: string) {
  const [account] = await db.select({ code: referralAccounts.code }).from(referralAccounts).where(eq(referralAccounts.code, code)).limit(1);
  if (!account) return null;
  const program = await getReferralProgram();
  const [countRow] = await db.select({ count: sql<number>`count(*)::int` }).from(referralConversions).where(and(eq(referralConversions.referralCode, code), eq(referralConversions.status, "qualified")));
  const referrals = await db.select({ status: referralConversions.status, createdAt: referralConversions.createdAt }).from(referralConversions).where(eq(referralConversions.referralCode, code)).orderBy(sql`${referralConversions.createdAt} desc`).limit(100);
  const rewards = await db.select({ tierId: referralRewards.tierId, rewardType: referralRewards.rewardType, rewardValue: referralRewards.rewardValue, createdAt: referralRewards.createdAt }).from(referralRewards).where(eq(referralRewards.referralCode, code)).orderBy(sql`${referralRewards.createdAt} desc`);
  return { qualified: Number(countRow?.count ?? 0), pending: referrals.filter((item) => item.status === "pending").length, referrals, rewards, tiers: program.tiers };
}
