import { eq } from "drizzle-orm";
import { db } from "@/db";
import { productComments, products } from "@/db/schema";
import { refreshProductRating } from "@/lib/reviews";
import {
  bodyTooLarge,
  cleanMultiline,
  cleanText,
  isSameOriginRequest,
  jsonError,
  jsonNoStore,
} from "@/lib/http";
import { checkRateLimit, hitRateLimit, rateLimitKey } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

/** Comentário de cliente: fica pendente até o admin aprovar. */
export async function POST(req: Request) {
  if (!isSameOriginRequest(req)) return jsonError("Origem não permitida.", 403);
  if (bodyTooLarge(req, 8 * 1024)) return jsonError("Comentário muito grande.", 413);

  const key = rateLimitKey(req);
  if (checkRateLimit("comentario", key, 10, 60 * 60 * 1000).limited)
    return jsonError("Muitos comentários em sequência. Tente mais tarde.", 429);

  const body = await req.json().catch(() => null);
  const productId = typeof body?.productId === "string" ? body.productId : "";
  const authorName = cleanText(body?.authorName, 60);
  const content = cleanMultiline(body?.content, 1000);
  const rating = Math.floor(Number(body?.rating));
  // Honeypot: campo invisível que só robôs preenchem.
  const website = typeof body?.website === "string" ? body.website : "";

  if (!/^[0-9a-f-]{36}$/i.test(productId))
    return jsonError("Produto inválido.", 400);
  if (authorName.length < 2) return jsonError("Informe seu nome.", 400);
  if (content.length < 3) return jsonError("Escreva um comentário.", 400);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5)
    return jsonError("Escolha uma nota de 1 a 5 estrelas.", 400);
  if (website) return jsonNoStore({ ok: true });

  const [product] = await db
    .select({ id: products.id })
    .from(products)
    .where(eq(products.id, productId))
    .limit(1);
  if (!product) return jsonError("Produto não encontrado.", 404);

  hitRateLimit("comentario", key, 60 * 60 * 1000);
  await db.insert(productComments).values({
    productId,
    authorName,
    content,
    rating,
    isApproved: false,
  });

  return jsonNoStore({
    ok: true,
    message: "Comentário enviado! Ele aparece após a aprovação da loja.",
  });
}
