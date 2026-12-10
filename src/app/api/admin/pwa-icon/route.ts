import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { appSettings } from "@/db/schema";
import { getAdminUser, isOwner } from "@/lib/auth";
import { verifyCsrf } from "@/lib/csrf";
import { isSameOriginRequest, jsonError } from "@/lib/http";
import { isUploadedMediaPath } from "@/lib/mediaPath";

export const dynamic = "force-dynamic";

/** Atualiza o ícone do PWA usado nos manifestos Android/iOS. */
export async function POST(req: Request) {
  const user = await getAdminUser();
  if (!user) return NextResponse.redirect(new URL("/admin/login", req.url), 303);
  if (!isOwner(user)) return NextResponse.redirect(new URL("/admin/produtos", req.url), 303);
  if (!isSameOriginRequest(req)) return jsonError("Origem não permitida.", 403);
  const fd = await req.formData().catch(() => null);
  if (!fd) return jsonError("Requisição inválida.", 400);
  if (!(await verifyCsrf(req, fd))) return jsonError("Sessão expirada. Atualize a página e tente novamente.", 403);

  const imageUrl = String(fd.get("imageUrl") ?? "").trim();
  if (imageUrl && !isUploadedMediaPath(imageUrl)) return jsonError("Selecione uma imagem enviada pelo painel.", 400);
  if (!imageUrl) {
    await db.delete(appSettings).where(eq(appSettings.key, "pwa_icon_url"));
  } else {
    await db.insert(appSettings).values({ key: "pwa_icon_url", value: imageUrl })
      .onConflictDoUpdate({ target: appSettings.key, set: { value: imageUrl, updatedAt: new Date() } });
  }
  return NextResponse.redirect(new URL("/admin/configuracoes?icon=updated", req.url), 303);
}
