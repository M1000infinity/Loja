import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { appSettings, products, referralConversions, referralRewards } from "@/db/schema";
import { getAdminUser, isOwner } from "@/lib/auth";
import { verifyCsrf } from "@/lib/csrf";
import { isSameOriginRequest, jsonError } from "@/lib/http";
import { redirectTo, redirectWithError, redirectWithSuccess } from "@/lib/adminUrl";
import { DEFAULT_REFERRAL_TIERS, type ReferralTier } from "@/lib/referrals";

export const dynamic = "force-dynamic";
const PATH = "/admin/indicacoes";

export async function POST(req: Request) {
  const user = await getAdminUser();
  if (!user) return redirectTo(req, "/admin/login");
  if (!isOwner(user)) return redirectTo(req, "/admin/produtos");
  if (!isSameOriginRequest(req)) return redirectWithError(req, PATH, "Origem não permitida.");
  const fd = await req.formData().catch(() => null);
  if (!fd) return redirectWithError(req, PATH, "Requisição inválida.");
  if (!(await verifyCsrf(req, fd))) return redirectWithError(req, PATH, "Sessão expirada. Atualize a página.");
  const enabled = fd.get("enabled") === "on";
  let raw: unknown;
  try { raw = JSON.parse(String(fd.get("tiers") ?? "[]")); } catch { return redirectWithError(req, PATH, "Níveis inválidos."); }
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > 8) return redirectWithError(req, PATH, "Configure entre 1 e 8 baús.");
  const tiers: ReferralTier[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < raw.length; i++) {
    const row = raw[i] as Partial<ReferralTier>;
    const id = String(row.id ?? `nivel-${i + 1}`).replace(/[^a-z0-9-]/gi, "").slice(0, 30) || `nivel-${i + 1}`;
    const invites = Number(row.invites);
    const type = row.type === "product" ? "product" : "coupon";
    const percent = Number(row.percent);
    const title = String(row.title ?? "").trim().slice(0, 45);
    const productId = String(row.productId ?? "");
    if (!title || !Number.isInteger(invites) || invites < 1 || invites > 1000 || seen.has(id)) return redirectWithError(req, PATH, "Cada baú precisa de nome e quantidade de indicações válida e única.");
    if (i > 0 && invites <= tiers[i - 1]!.invites) return redirectWithError(req, PATH, "Os baús seguintes precisam exigir mais indicações que os anteriores.");
    if (type === "coupon" && (!Number.isInteger(percent) || percent < 5 || percent > 15)) return redirectWithError(req, PATH, "Os cupons de recompensa devem ser de 5% a 15%.");
    let productLabel = "";
    if (type === "product") {
      if (!/^[0-9a-f-]{36}$/i.test(productId)) return redirectWithError(req, PATH, `Escolha um produto exclusivo para ${title}.`);
      const [prize] = await db.select({ id: products.id, name: products.name }).from(products).where(eq(products.id, productId)).limit(1);
      if (!prize) return redirectWithError(req, PATH, "O produto escolhido não existe mais.");
      productLabel = prize.name;
    }
    seen.add(id);
    tiers.push({ id, title, invites, type, percent, productId, productLabel });
  }
  const value = JSON.stringify({ enabled, tiers });
  await db.insert(appSettings).values({ key: "referral_program_json", value, updatedAt: new Date() }).onConflictDoUpdate({ target: appSettings.key, set: { value, updatedAt: new Date() } });
  return redirectWithSuccess(req, PATH, "Programa de indicações atualizado.");
}

export async function GET() {
  const user = await getAdminUser();
  if (!user || !isOwner(user)) return jsonError("Acesso negado.", 403);
  const [counts] = await db.select({ conversions: sql<number>`count(*)::int`, qualified: sql<number>`count(*) filter (where ${referralConversions.status} = 'qualified')::int` }).from(referralConversions);
  const [prizes] = await db.select({ count: sql<number>`count(*)::int` }).from(referralRewards);
  return Response.json({ conversions: Number(counts?.conversions ?? 0), qualified: Number(counts?.qualified ?? 0), rewards: Number(prizes?.count ?? 0) }, { headers: { "Cache-Control": "no-store" } });
}
