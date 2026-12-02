import { getAdminUser, isOwner } from "@/lib/auth";
import { verifyCsrf } from "@/lib/csrf";
import { saveMedia } from "@/lib/media";
import { bodyTooLarge, isSameOriginRequest, jsonError, jsonNoStore } from "@/lib/security";
import { checkRateLimit, hitRateLimit, rateLimitKey } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const WINDOW_MS = 60 * 60 * 1000;

/**
 * Upload de imagem/vídeo.
 *  - owner: imagens e vídeos (banners e produtos);
 *  - staff: somente imagens (cadastro de produtos).
 * O tipo real do arquivo é validado por magic bytes em `saveMedia`.
 */
export async function POST(req: Request) {
  if (!isSameOriginRequest(req)) return jsonError("Origem não permitida.", 403);
  // 60 MB de vídeo + overhead do multipart.
  if (bodyTooLarge(req, 64 * 1024 * 1024)) return jsonError("Arquivo muito grande.", 413);

  const user = await getAdminUser();
  if (!user) return jsonError("Sessão expirada. Entre novamente.", 401);

  const fd = await req.formData().catch(() => null);
  if (!fd) return jsonError("Envio inválido.", 400);
  if (!(await verifyCsrf(req, fd)))
    return jsonError("Não foi possível confirmar o envio. Atualize a página e tente de novo.", 403);

  const key = rateLimitKey(req, user.email);
  const limit = checkRateLimit("upload", key, 120, WINDOW_MS);
  if (limit.limited) return jsonError("Muitos envios em pouco tempo. Aguarde um pouco.", 429);
  hitRateLimit("upload", key, WINDOW_MS);

  const file = fd.get("file");
  if (!(file instanceof File)) return jsonError("Selecione um arquivo.", 400);

  const kindHint = String(fd.get("kind") ?? "");
  const kind = kindHint === "image" || kindHint === "video" ? kindHint : undefined;

  if (!isOwner(user) && kind === "video")
    return jsonError("Somente o admin principal pode enviar vídeos.", 403);

  const result = await saveMedia(file, {
    kind: isOwner(user) ? kind : "image",
  });
  if ("error" in result) return jsonError(result.error, 400);

  return jsonNoStore({ ok: true, ...result });
}
