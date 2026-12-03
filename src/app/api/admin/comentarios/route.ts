import { eq } from "drizzle-orm";
import { db } from "@/db";
import { productComments } from "@/db/schema";
import { getAdminUser, isOwner } from "@/lib/auth";
import { verifyCsrf } from "@/lib/csrf";
import { redirectTo, redirectWithError, redirectWithSuccess } from "@/lib/adminUrl";
import { isSameOriginRequest } from "@/lib/security";

export const dynamic = "force-dynamic";

const PATH = "/admin/comentarios";
const isUuid = (v: string) => /^[0-9a-f-]{36}$/i.test(v);

/** Moderação de comentários: exclusiva do admin principal. */
export async function POST(req: Request) {
  const user = await getAdminUser();
  if (!user) return redirectTo(req, "/admin/login");
  if (!isOwner(user)) return redirectTo(req, "/admin/produtos");
  if (!isSameOriginRequest(req)) return redirectWithError(req, PATH, "Origem não permitida.");

  const fd = await req.formData();
  if (!(await verifyCsrf(req, fd)))
    return redirectWithError(req, PATH, "Não foi possível confirmar a operação.");

  const intent = String(fd.get("intent") ?? "");
  const id = String(fd.get("id") ?? "");
  if (!isUuid(id)) return redirectWithError(req, PATH, "Comentário inválido.");

  if (intent === "approve") {
    await db
      .update(productComments)
      .set({ isApproved: true })
      .where(eq(productComments.id, id));
    return redirectWithSuccess(req, PATH, "Comentário aprovado e publicado.");
  }
  if (intent === "hide") {
    await db
      .update(productComments)
      .set({ isApproved: false })
      .where(eq(productComments.id, id));
    return redirectWithSuccess(req, PATH, "Comentário ocultado.");
  }
  if (intent === "delete") {
    await db.delete(productComments).where(eq(productComments.id, id));
    return redirectWithSuccess(req, PATH, "Comentário excluído.");
  }
  return redirectWithError(req, PATH, "Ação inválida.");
}
