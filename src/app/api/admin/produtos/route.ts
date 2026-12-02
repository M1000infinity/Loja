import { eq } from "drizzle-orm";
import { db } from "@/db";
import { products } from "@/db/schema";
import { getAdminUser, isOwner } from "@/lib/auth";
import { verifyCsrf } from "@/lib/csrf";
import { redirectTo, redirectWithError, redirectWithSuccess } from "@/lib/adminUrl";
import { slugify } from "@/lib/format";
import { parseMoneyToCents } from "@/lib/validation";
import { cleanMultiline, cleanText, isSameOriginRequest, safePublicUrl } from "@/lib/security";

export const dynamic = "force-dynamic";

const BASE = "/admin/produtos";
const isUuid = (v: string) => /^[0-9a-f-]{36}$/i.test(v);
const CSRF_MSG = "Não foi possível confirmar a operação. Atualize a página e tente novamente.";

function lines(raw: unknown): string[] {
  return String(raw ?? "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => safePublicUrl(s))
    .filter((s): s is string => !!s);
}

export async function POST(req: Request) {
  const user = await getAdminUser();
  if (!user) return redirectTo(req, "/admin/login");
  if (!isSameOriginRequest(req)) return redirectWithError(req, BASE, "Origem não permitida.");

  const fd = await req.formData();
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

  if (!name) return redirectWithError(req, BASE, "Informe o nome.");
  if (!slug) return redirectWithError(req, BASE, "Slug inválido.");
  if (priceCents === null || priceCents < 0)
    return redirectWithError(req, BASE, "Preço inválido (ex.: 99,90).");

  const statusRaw = String(fd.get("stockStatus") ?? "");
  const stockStatus = (["available", "preorder", "sold_out"].includes(statusRaw)
    ? statusRaw
    : "available") as "available" | "preorder" | "sold_out";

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
    imageUrl: safePublicUrl(fd.get("imageUrl")),
    gallery: lines(fd.get("gallery")).join("\n") || null,
    videoUrl: safePublicUrl(fd.get("videoUrl")),
    stockStatus,
    expectedDate,
  };

  const videoField = safePublicUrl(fd.get("videoUrl"));
  if (String(fd.get("videoUrl") ?? "").trim() && !videoField)
    return redirectWithError(req, BASE, "Endereço de vídeo inválido. Use o botão de envio.");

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
