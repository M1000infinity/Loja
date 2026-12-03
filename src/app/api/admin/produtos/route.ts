import { eq } from "drizzle-orm";
import { db } from "@/db";
import { products } from "@/db/schema";
import { getAdminUser, isOwner } from "@/lib/auth";
import { verifyCsrf } from "@/lib/csrf";
import { redirectTo, redirectWithError, redirectWithSuccess } from "@/lib/adminUrl";
import { slugify } from "@/lib/format";
import { parseMoneyToCents } from "@/lib/validation";
import { cleanMultiline, cleanText, isSameOriginRequest, safePublicUrl } from "@/lib/http";
import { isUploadedMediaPath, onlyUploadedMedia } from "@/lib/mediaPath";

export const dynamic = "force-dynamic";

const BASE = "/admin/produtos";
const isUuid = (v: string) => /^[0-9a-f-]{36}$/i.test(v);
const CSRF_MSG = "Não foi possível confirmar a operação. Atualize a página e tente novamente.";

export async function POST(req: Request) {
  const user = await getAdminUser();
  if (!user) return redirectTo(req, "/admin/login");
  if (!isSameOriginRequest(req)) return redirectWithError(req, BASE, "Origem não permitida.");

  const fd = await req.formData().catch(() => null);
  if (!fd) return redirectWithError(req, BASE, "Requisição inválida.");
  if (!(await verifyCsrf(req, fd))) return redirectWithError(req, BASE, CSRF_MSG);

  const intent = String(fd.get("intent") ?? "save");
  const id = String(fd.get("id") ?? "").trim();
  const owner = isOwner(user);

  // ---- Ações exclusivas do admin principal --------------------------------
  if (intent === "delete") {
    if (!owner) return redirectWithError(req, BASE, "Somente o admin principal pode excluir produtos.");
    if (!isUuid(id)) return redirectWithError(req, BASE, "Registro inválido.");
    await db.delete(products).where(eq(products.id, id));
    return redirectWithSuccess(req, BASE, "Produto excluído.");
  }

  if (intent === "publish") {
    if (!owner) return redirectWithError(req, BASE, "Somente o admin principal pode publicar produtos.");
    if (!isUuid(id)) return redirectWithError(req, BASE, "Registro inválido.");
    const active = String(fd.get("active") ?? "") === "1";
    await db.update(products).set({ isActive: active }).where(eq(products.id, id));
    return redirectWithSuccess(req, BASE, active ? "Produto publicado." : "Produto despublicado.");
  }

  // ---- Criação / edição ---------------------------------------------------
  // A equipe só pode CRIAR produtos novos. Editar produto existente é do
  // admin principal (regra do dono da loja), sempre validado no servidor.
  const editingId = isUuid(id) ? id : null;
  if (editingId && !owner)
    return redirectWithError(
      req,
      BASE,
      "A equipe pode cadastrar novos produtos, mas não alterar os já existentes.",
    );

  const name = cleanText(fd.get("name"), 120);
  const slug = slugify(String(fd.get("slug") ?? "") || name);
  const priceCents = parseMoneyToCents(String(fd.get("price") ?? ""));
  const compareAtRaw = String(fd.get("compareAtPrice") ?? "").trim();
  const compareAtParsed = compareAtRaw
    ? parseMoneyToCents(compareAtRaw)
    : null;

  if (!name) return redirectWithError(req, BASE, "Informe o nome.");
  if (!slug) return redirectWithError(req, BASE, "Slug inválido.");
  if (priceCents === null || priceCents < 0)
    return redirectWithError(req, BASE, "Preço inválido (ex.: 99,90).");
  if (compareAtRaw && compareAtParsed === null)
    return redirectWithError(req, BASE, "Preço anterior inválido (ex.: 200,00).");
  if (compareAtParsed !== null && compareAtParsed <= priceCents)
    return redirectWithError(
      req,
      BASE,
      "O preço anterior precisa ser maior que o preço atual para exibir o desconto.",
    );
  const compareAtPriceCents = compareAtParsed;

  const statusRaw = String(fd.get("stockStatus") ?? "");
  let stockStatus = (["available", "preorder", "sold_out"].includes(statusRaw)
    ? statusRaw
    : "available") as "available" | "preorder" | "sold_out";

  const quantityRaw = parseInt(String(fd.get("stockQuantity") ?? "0"), 10);
  const stockQuantity = Number.isFinite(quantityRaw)
    ? Math.min(99999, Math.max(0, quantityRaw))
    : 0;
  if (stockQuantity === 0) stockStatus = "sold_out";
  // Voltou a ter unidades: um status "esgotado" antigo não pode continuar
  // escondendo o produto da vitrine/filtro.
  if (stockQuantity > 0 && stockStatus === "sold_out") stockStatus = "available";

  const categoryIdRaw = String(fd.get("categoryId") ?? "").trim();
  const expectedDateRaw = String(fd.get("expectedDate") ?? "").trim();
  const expectedDate = /^\d{4}-\d{2}-\d{2}$/.test(expectedDateRaw) ? expectedDateRaw : null;

  const values = {
    categoryId: isUuid(categoryIdRaw) ? categoryIdRaw : null,
    name,
    slug,
    variant: cleanText(fd.get("variant"), 200) || null,
    description: cleanMultiline(fd.get("description"), 5000) || null,
    specs: cleanMultiline(fd.get("specs"), 3000) || null,
    priceCents,
    compareAtPriceCents,
    imageUrl: isUploadedMediaPath(fd.get("imageUrl"))
      ? String(fd.get("imageUrl")).trim()
      : null,
    gallery: onlyUploadedMedia(fd.get("gallery")).join("\n") || null,
    videoUrl: isUploadedMediaPath(fd.get("videoUrl"))
      ? String(fd.get("videoUrl")).trim()
      : null,
    stockQuantity,
    stockStatus,
    expectedDate,
  };

  // Imagens e vídeos só podem vir do upload. Nenhum link externo é aceito.
  const rawImage = String(fd.get("imageUrl") ?? "").trim();
  if (rawImage && !isUploadedMediaPath(rawImage))
    return redirectWithError(req, BASE, "A imagem precisa ser enviada do seu computador.");
  const rawVideo = String(fd.get("videoUrl") ?? "").trim();
  if (rawVideo && !isUploadedMediaPath(rawVideo))
    return redirectWithError(req, BASE, "O vídeo precisa ser enviado do seu computador.");
  const rawGallery = String(fd.get("gallery") ?? "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  if (rawGallery.some((url) => !isUploadedMediaPath(url)))
    return redirectWithError(req, BASE, "Todas as fotos da galeria precisam ser enviadas do computador.");

  let savedId = editingId;

  try {
    if (editingId) {
      await db
        .update(products)
        .set({ ...values, isActive: fd.get("isActive") === "on" })
        .where(eq(products.id, editingId));
    } else {
      // Produto novo da equipe entra despublicado: publicar é do owner.
      const [created] = await db
        .insert(products)
        .values({ ...values, isActive: owner ? fd.get("isActive") === "on" : false })
        .returning({ id: products.id });
      savedId = created.id;
    }
  } catch {
    return redirectWithError(req, BASE, "Slug já existe ou dados inválidos.");
  }

  const target = savedId ? `${BASE}?edit=${savedId}` : BASE;
  const message = editingId
    ? "Alterações salvas."
    : owner
      ? "Produto criado. Agora você pode adicionar fotos e vídeos."
      : "Produto criado e enviado para revisão. O admin principal publica quando quiser.";
  return redirectWithSuccess(req, target, message);
}
