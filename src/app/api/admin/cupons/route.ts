import { eq } from "drizzle-orm";
import { db } from "@/db";
import { coupons } from "@/db/schema";
import { getAdminUser, isOwner } from "@/lib/auth";
import { verifyCsrf } from "@/lib/csrf";
import { redirectTo, redirectWithError, redirectWithSuccess } from "@/lib/adminUrl";
import { isSameOriginRequest } from "@/lib/http";
import { normalizeCouponCode } from "@/lib/coupons";
import { parseMoneyToCents } from "@/lib/validation";

export const dynamic = "force-dynamic";

const PATH = "/admin/cupons";
const CSRF_MSG = "Não foi possível confirmar a operação. Atualize a página e tente novamente.";
const isUuid = (v: string) => /^[0-9a-f-]{36}$/i.test(v);

function parseDate(value: string): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function POST(req: Request) {
  const user = await getAdminUser();
  if (!user) return redirectTo(req, "/admin/login");
  if (!isOwner(user)) return redirectTo(req, "/admin/produtos");
  if (!isSameOriginRequest(req)) return redirectWithError(req, PATH, "Origem não permitida.");

  const fd = await req.formData().catch(() => null);
  if (!fd) return redirectWithError(req, PATH, "Requisição inválida.");
  if (!(await verifyCsrf(req, fd))) return redirectWithError(req, PATH, CSRF_MSG);

  const intent = String(fd.get("intent") ?? "save");
  const id = String(fd.get("id") ?? "").trim();

  if (intent === "delete") {
    if (!isUuid(id)) return redirectWithError(req, PATH, "Registro inválido.");
    await db.delete(coupons).where(eq(coupons.id, id));
    return redirectWithSuccess(req, PATH, "Cupom excluído.");
  }

  if (intent === "toggle") {
    if (!isUuid(id)) return redirectWithError(req, PATH, "Registro inválido.");
    const active = String(fd.get("active") ?? "") === "1";
    await db.update(coupons).set({ isActive: active }).where(eq(coupons.id, id));
    return redirectWithSuccess(req, PATH, active ? "Cupom ativado." : "Cupom desativado.");
  }

  const code = normalizeCouponCode(fd.get("code"));
  if (code.length < 3) return redirectWithError(req, PATH, "Informe um código com pelo menos 3 caracteres.");

  const discountType = String(fd.get("discountType") ?? "percent") === "fixed" ? "fixed" : "percent";
  let discountValue: number;
  if (discountType === "percent") {
    discountValue = parseInt(String(fd.get("discountValue") ?? ""), 10);
    if (!Number.isFinite(discountValue) || discountValue < 1 || discountValue > 100)
      return redirectWithError(req, PATH, "O percentual deve ser entre 1 e 100.");
  } else {
    const cents = parseMoneyToCents(String(fd.get("discountValue") ?? ""));
    if (cents === null || cents < 1)
      return redirectWithError(req, PATH, "Informe o valor do desconto (ex.: 10,00).");
    discountValue = cents;
  }

  const minRaw = String(fd.get("minSubtotal") ?? "").trim();
  let minSubtotalCents = 0;
  if (minRaw) {
    const cents = parseMoneyToCents(minRaw);
    if (cents === null || cents < 0)
      return redirectWithError(req, PATH, "Subtotal mínimo inválido.");
    minSubtotalCents = cents;
  }

  const maxUsesRaw = String(fd.get("maxUses") ?? "").trim();
  let maxUses: number | null = null;
  if (maxUsesRaw) {
    const n = parseInt(maxUsesRaw, 10);
    if (!Number.isFinite(n) || n < 1)
      return redirectWithError(req, PATH, "Limite de usos inválido.");
    maxUses = Math.min(1_000_000, n);
  }

  const startsAt = parseDate(String(fd.get("startsAt") ?? ""));
  const expiresAt = parseDate(String(fd.get("expiresAt") ?? ""));
  if (startsAt && expiresAt && expiresAt < startsAt)
    return redirectWithError(req, PATH, "A validade final deve ser depois do início.");

  const values = {
    code,
    description: String(fd.get("description") ?? "").trim().slice(0, 160) || null,
    discountType,
    discountValue,
    minSubtotalCents,
    maxUses,
    startsAt,
    expiresAt,
    isActive: fd.get("isActive") === "on",
  } as const;

  const editingId = isUuid(id) ? id : null;
  try {
    if (editingId) {
      await db.update(coupons).set(values).where(eq(coupons.id, editingId));
    } else {
      await db.insert(coupons).values(values);
    }
  } catch {
    return redirectWithError(req, PATH, "Código já existe ou dados inválidos.");
  }

  return redirectWithSuccess(
    req,
    PATH,
    editingId ? "Cupom atualizado." : "Cupom criado.",
  );
}
