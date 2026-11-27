import { NextResponse } from "next/server";
import { getSettings } from "@/lib/config";
import { calcShipping } from "@/lib/shipping";

export async function POST(req: Request) {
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
