import { eq } from "drizzle-orm";
import { db } from "@/db";
import { coupons } from "@/db/schema";

export type CouponRow = typeof coupons.$inferSelect;

export type CouponInput = {
  code: string;
  description?: string | null;
  discountType: "percent" | "fixed";
  discountValue: number;
  minSubtotalCents?: number;
  maxUses?: number | null;
  startsAt?: Date | null;
  expiresAt?: Date | null;
  isActive?: boolean;
};

export function normalizeCouponCode(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "")
    .slice(0, 32);
}

export function couponDiscountCents(
  coupon: Pick<
    CouponRow,
    "discountType" | "discountValue" | "minSubtotalCents"
  >,
  subtotalCents: number,
): number {
  const subtotal = Math.max(0, Math.floor(subtotalCents));
  if (subtotal < Math.max(0, coupon.minSubtotalCents)) return 0;
  if (coupon.discountType === "percent") {
    const percent = Math.min(100, Math.max(0, coupon.discountValue));
    return Math.min(subtotal, Math.floor((subtotal * percent) / 100));
  }
  return Math.min(subtotal, Math.max(0, Math.floor(coupon.discountValue)));
}

export function couponProblem(
  coupon: CouponRow | null | undefined,
  subtotalCents: number,
  now = new Date(),
): string | null {
  if (!coupon) return "Cupom não encontrado.";
  if (!coupon.isActive) return "Este cupom não está ativo.";
  if (coupon.startsAt && coupon.startsAt > now) return "Este cupom ainda não começou.";
  if (coupon.expiresAt && coupon.expiresAt < now) return "Este cupom expirou.";
  if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses)
    return "Este cupom atingiu o limite de usos.";
  if (subtotalCents < coupon.minSubtotalCents)
    return "O subtotal ainda não atinge o mínimo para este cupom.";
  return null;
}

export async function findCouponByCode(code: string): Promise<CouponRow | null> {
  const normalized = normalizeCouponCode(code);
  if (!normalized) return null;
  const [row] = await db
    .select()
    .from(coupons)
    .where(eq(coupons.code, normalized))
    .limit(1);
  return row ?? null;
}

export type CouponApplication =
  | {
      ok: true;
      coupon: CouponRow;
      discountCents: number;
    }
  | { ok: false; error: string };

export async function validateCouponForSubtotal(
  code: string,
  subtotalCents: number,
): Promise<CouponApplication> {
  const coupon = await findCouponByCode(code);
  const problem = couponProblem(coupon, subtotalCents);
  if (problem || !coupon) return { ok: false, error: problem ?? "Cupom inválido." };
  const discountCents = couponDiscountCents(coupon, subtotalCents);
  if (discountCents <= 0)
    return { ok: false, error: "Este cupom não gera desconto para este subtotal." };
  return { ok: true, coupon, discountCents };
}
