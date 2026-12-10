import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { pushCampaigns, pushSubscriptions } from "@/db/schema";
import { getAdminUser, isOwner } from "@/lib/auth";
import { verifyCsrf } from "@/lib/csrf";
import { bodyTooLarge, isSameOriginRequest, jsonError } from "@/lib/http";
import { redirectTo, redirectWithError, redirectWithSuccess } from "@/lib/adminUrl";
import { configureWebPush, pushConfiguration } from "@/lib/push";

export const dynamic = "force-dynamic";
const PATH = "/admin/notificacoes";

function cleanTarget(raw: string) {
  const target = raw.trim() || "/";
  if (!target.startsWith("/") || target.startsWith("//") || target.includes("\\") || target.length > 300) return null;
  return target;
}

export async function POST(req: Request) {
  const user = await getAdminUser();
  if (!user) return redirectTo(req, "/admin/login");
  if (!isOwner(user)) return redirectTo(req, "/admin/produtos");
  if (!isSameOriginRequest(req)) return redirectWithError(req, PATH, "Origem não permitida.");
  if (bodyTooLarge(req, 8 * 1024)) return redirectWithError(req, PATH, "Mensagem muito grande.");
  const form = await req.formData().catch(() => null);
  if (!form) return redirectWithError(req, PATH, "Formulário inválido.");
  if (!(await verifyCsrf(req, form))) return redirectWithError(req, PATH, "Sessão expirada. Atualize a página e tente novamente.");
  const config = pushConfiguration();
  if (!config.ready) return redirectWithError(req, PATH, "Configure as três chaves VAPID indicadas nesta página antes do envio.");
  const title = String(form.get("title") ?? "").trim().slice(0, 60);
  const body = String(form.get("body") ?? "").trim().slice(0, 180);
  const targetUrl = cleanTarget(String(form.get("url") ?? "/"));
  if (title.length < 2 || body.length < 4 || !targetUrl) return redirectWithError(req, PATH, "Confira o título, a mensagem e o link interno.");
  const subscriptions = await db.select().from(pushSubscriptions);
  if (!subscriptions.length) return redirectWithError(req, PATH, "Ainda não há clientes inscritos. Publique a loja e peça que ativem as notificações no navegador.");

  let push: ReturnType<typeof configureWebPush>;
  try { push = configureWebPush(); }
  catch { return redirectWithError(req, PATH, "As chaves VAPID não puderam ser carregadas."); }
  let sentCount = 0;
  let failedCount = 0;
  const expired: string[] = [];
  const payload = JSON.stringify({ title, body, url: targetUrl, icon: "/icone?size=192", badge: "/icons/icon-192.png" });
  // Batches avoid flooding the push service for a large list.
  for (let i = 0; i < subscriptions.length; i += 20) {
    const batch = subscriptions.slice(i, i + 20);
    const results = await Promise.all(batch.map(async (record) => {
      try {
        await push.sendNotification({ endpoint: record.endpoint, keys: { p256dh: record.p256dh, auth: record.auth } }, payload, { TTL: 60 * 60 * 24 });
        sentCount++;
      } catch (error) {
        failedCount++;
        const statusCode = Number((error as { statusCode?: number }).statusCode);
        if (statusCode === 404 || statusCode === 410) expired.push(record.endpoint);
      }
    }));
    void results;
  }
  if (expired.length) await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, expired[0]!));
  // Purge stale endpoints in parallel; each endpoint is a primary key.
  await Promise.all(expired.slice(1).map((endpoint) => db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint))));
  await db.insert(pushCampaigns).values({ title, body, targetUrl, sentCount, failedCount, createdBy: user.email });
  return redirectWithSuccess(req, PATH, `Envio concluído: ${sentCount} entregue(s) ao serviço push, ${failedCount} falha(s). O aparelho pode receber a notificação quando estiver online.`);
}

export async function GET() {
  const user = await getAdminUser();
  if (!user || !isOwner(user)) return jsonError("Acesso negado.", 403);
  const [subscriptions, campaigns] = await Promise.all([
    db.select({ endpoint: pushSubscriptions.endpoint }).from(pushSubscriptions),
    db.select().from(pushCampaigns).orderBy(desc(pushCampaigns.createdAt)).limit(20),
  ]);
  return Response.json({ subscribed: subscriptions.length, campaigns }, { headers: { "Cache-Control": "no-store" } });
}
