import { eq } from "drizzle-orm";
import { db } from "@/db";
import { categories } from "@/db/schema";
import { getAdminUser, isOwner } from "@/lib/auth";
import { verifyCsrf } from "@/lib/csrf";
import {
  redirectTo,
  redirectWithError,
  redirectWithSuccess,
} from "@/lib/adminUrl";
import { slugify } from "@/lib/format";
import { isUploadedMediaPath } from "@/lib/mediaPath";
import { isSameOriginRequest } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const user = await getAdminUser();
  if (!user) return redirectTo(req, "/admin/login");

  const path = "/admin/categorias";
  // Categorias são do admin principal.
  if (!isOwner(user)) return redirectTo(req, "/admin/produtos");
  if (!isSameOriginRequest(req)) return redirectWithError(req, path, "Origem não permitida.");

  const fd = await req.formData().catch(() => null);
  if (!fd) return redirectWithError(req, path, "Requisição inválida.");
  if (!(await verifyCsrf(req, fd)))
    return redirectWithError(
      req,
      path,
      "Não foi possível confirmar a operação. Atualize a página e tente novamente.",
    );
  const intent = String(fd.get("intent") ?? "save");
  const id = String(fd.get("id") ?? "").trim();

  if (intent === "delete") {
    if (!/^[0-9a-f-]{36}$/i.test(id))
      return redirectWithError(req, path, "Registro inválido.");
    await db.delete(categories).where(eq(categories.id, id));
    return redirectWithSuccess(req, path, "Categoria excluída.");
  }

  const name = String(fd.get("name") ?? "").trim();
  const slug = slugify(String(fd.get("slug") ?? "") || name);
  if (!name) return redirectWithError(req, path, "Informe o nome.");
  if (!slug) return redirectWithError(req, path, "Slug inválido.");

  const rawImage = String(fd.get("imageUrl") ?? "").trim();
  if (rawImage && !isUploadedMediaPath(rawImage))
    return redirectWithError(req, path, "A imagem precisa ser enviada do seu computador.");

  const values = {
    name,
    slug,
    imageUrl: isUploadedMediaPath(rawImage) ? rawImage : null,
    displayOrder: parseInt(String(fd.get("displayOrder") ?? ""), 10) || 0,
    isActive: fd.get("isActive") === "on",
  };

  const editingId = /^[0-9a-f-]{36}$/i.test(id) ? id : null;

  try {
    if (editingId)
      await db.update(categories).set(values).where(eq(categories.id, editingId));
    else await db.insert(categories).values(values);
  } catch {
    return redirectWithError(req, path, "Slug já existe ou dados inválidos.");
  }

  return redirectWithSuccess(
    req,
    path,
    editingId ? "Categoria atualizada." : "Categoria criada.",
  );
}