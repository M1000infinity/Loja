import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const steps: string[] = [];
  try {
    const { ensureSchema } = await import("@/db/migrate");
    await ensureSchema();
    steps.push("Tabelas criadas/verificadas com sucesso.");
  } catch (err) {
    steps.push(`Erro ao criar tabelas: ${(err as Error).message}`);
    return NextResponse.json({ ok: false, steps }, { status: 500 });
  }
  try {
    const { seedIfEmpty } = await import("@/lib/seed");
    await seedIfEmpty();
    steps.push("Dados iniciais (admin + exemplo) populados.");
  } catch (err) {
    steps.push(`Aviso no seed: ${(err as Error).message}`);
  }
  return NextResponse.json({ ok: true, steps });
}
