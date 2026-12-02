import { NextResponse } from "next/server";
import { getSettings } from "@/lib/config";
import { calcShipping } from "@/lib/shipping";
import { bodyTooLarge, isSameOriginRequest, jsonError } from "@/lib/security";
import { checkRateLimit, rateLimitKey } from "@/lib/rateLimit";

export async function POST(req: Request) {
  if (!isSameOriginRequest(req)) return jsonError("Origem não permitida.", 403);
  if (bodyTooLarge(req, 8 * 1024)) return jsonError("Requisição muito grande.", 413);
  if (checkRateLimit("frete", rateLimitKey(req), 60, 60 * 1000).limited)
    return jsonError("Muitas consultas. Aguarde um instante.", 429);

  const body = await req.json().catch(() => null);
  if (!body || typeof body.cep !== "string" || !Array.isArray(body.items))
    return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });

  const result = calcShipping(body.cep);
  if (!result) {
    const { delivery } = getSettings();
    return NextResponse.json(
      { error: `Entregamos apenas no CEP ${delivery.cepFormatted}.` },
      { status: 400 },
    );
  }
  return NextResponse.json(result);
}
