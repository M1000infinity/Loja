import { eq } from "drizzle-orm";
import { db } from "@/db";
import { banners } from "@/db/schema";
import { getAdminUser, isOwner } from "@/lib/auth";
import { verifyCsrf } from "@/lib/csrf";
import { redirectTo, redirectWithError, redirectWithSuccess } from "@/lib/adminUrl";
import { cleanText, isSameOriginRequest, safePublicUrl } from "@/lib/http";
import { isUploadedMediaPath } from "@/lib/mediaPath";
import { nextBannerOrder, findBanner } from "@/lib/banners";

export const dynamic = "force-dynamic";

const PATH = "/admin/banners";
const CSRF_MSG = "Não foi possível confirmar a operação. Atualize a página e tente novamente.";
const isUuid = (v: string) => /^[0-9a-f-]{36}$/i.test(v);

/** Banners são administrados SOMENTE pelo admin principal. */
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
    await db.delete(banners).where(eq(banners.id, id));
    return redirectWithSuccess(req, PATH, "Banner excluído.");
  }

  if (intent === "toggle") {
    if (!isUuid(id)) return redirectWithError(req, PATH, "Registro inválido.");
    const active = String(fd.get("active") ?? "") === "1";
    await db.update(banners).set({ isActive: active }).where(eq(banners.id, id));
    return redirectWithSuccess(req, PATH, active ? "Banner visível na loja." : "Banner oculto.");
  }

  if (intent !== "save") return redirectWithError(req, PATH, "Ação inválida.");

  // ---- salvar -------------------------------------------------------------
  const title = cleanText(fd.get("title"), 80);
  const subtitle = cleanText(fd.get("subtitle"), 160) || null;
  const rawImage = String(fd.get("imageUrl") ?? "").trim();
  const imageUrl = isUploadedMediaPath(rawImage) ? rawImage : null;
  const ctaLabel = cleanText(fd.get("ctaLabel"), 40) || null;
  const ctaHrefRaw = String(fd.get("ctaHref") ?? "").trim();
  const orderRaw = parseInt(String(fd.get("displayOrder") ?? "0"), 10);
  const displayOrder = Number.isFinite(orderRaw) ? Math.min(999, Math.max(0, orderRaw)) : 0;

  if (!title) return redirectWithError(req, PATH, "Informe o título do banner.");
  if (!imageUrl)
    return redirectWithError(req, PATH, "Envie uma imagem do seu computador para o banner.");

  // Botão: caminho interno ou endereço https.
  let ctaHref: string | null = null;
  if (ctaHrefRaw) {
    if (ctaHrefRaw.startsWith("/")) {
      ctaHref = safePublicUrl(ctaHrefRaw);
    } else {
      const url = safePublicUrl(ctaHrefRaw);
      ctaHref = url;
    }
    if (!ctaHref)
      return redirectWithError(req, PATH, "Link do botão inválido. Use um caminho (/produtos) ou https://…");
  }

  const editing = isUuid(id) ? await findBanner(id) : null;

  if (editing) {
    await db
      .update(banners)
      .set({
        title,
        subtitle,
        imageUrl,
        ctaLabel: ctaLabel && ctaHref ? ctaLabel : null,
        ctaHref: ctaLabel && ctaHref ? ctaHref : null,
        displayOrder,
        isActive: fd.get("isActive") === "on",
      })
      .where(eq(banners.id, editing.id));
    return redirectWithSuccess(req, PATH, "Banner atualizado.");
  }

  await db.insert(banners).values({
    title,
    subtitle,
    imageUrl,
    ctaLabel: ctaLabel && ctaHref ? ctaLabel : null,
    ctaHref: ctaLabel && ctaHref ? ctaHref : null,
    displayOrder: displayOrder || (await nextBannerOrder()),
    isActive: fd.get("isActive") === "on",
  });
  return redirectWithSuccess(req, PATH, "Banner adicionado ao carrossel.");
}
