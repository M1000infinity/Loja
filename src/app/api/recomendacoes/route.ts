import { jsonError, jsonNoStore } from "@/lib/http";
import { recommendationsForCart, toRecommendation } from "@/lib/recommendations";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const ids = (url.searchParams.get("ids") ?? "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
  if (ids.length === 0 || ids.length > 50)
    return jsonError("Informe os produtos do carrinho.", 400);
  if (ids.some((id) => !/^[0-9a-f-]{36}$/i.test(id)))
    return jsonError("Produto inválido.", 400);

  const items = await recommendationsForCart(ids, 4);
  return jsonNoStore({ items: items.map(toRecommendation) });
}
