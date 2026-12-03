import { NextResponse } from "next/server";
import { validateProductionEnv } from "@/lib/env";
import { syncAdmin } from "@/lib/seed";

export const dynamic = "force-dynamic";

/**
 * Bootstrap controlado: cria/atualiza o site e sincroniza o admin a partir
 * das variáveis de ambiente.
 *
 *  - Em produção: exige `Authorization: Bearer $SETUP_TOKEN` com token forte.
 *    Sem SETUP_TOKEN configurado o endpoint fica fechado (404-ish 401).
 *  - Em desenvolvimento: liberado para facilitar o primeiro acesso local.
 *
 * Nunca cria catálogo de exemplo em produção.
 */
export async function GET(req: Request) {
  const isProd = process.env.NODE_ENV === "production";

  if (isProd) {
    const token = process.env.SETUP_TOKEN ?? "";
    const auth = req.headers.get("authorization") ?? "";
    const provided = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
    if (token.length < 32 || !provided || provided !== token)
      return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const problems = validateProductionEnv();
  if (problems.length > 0)
    return NextResponse.json({ ok: false, problems }, { status: 500 });

  const steps: string[] = [];
  try {
    const { ensureSchemaSafe } = await import("@/db/migrate");
    const migrated = await ensureSchemaSafe();
    steps.push(migrated ? "Tabelas verificadas." : "Falha ao verificar tabelas (ver logs).");
    await syncAdmin();
    steps.push("Admin sincronizado com as variáveis de ambiente.");
    if (!isProd && process.env.SEED_DEMO_DATA !== "0") {
      const { seedIfEmpty } = await import("@/lib/seed");
      await seedIfEmpty();
      steps.push("Catálogo de exemplo verificado (somente fora de produção).");
    }
  } catch (err) {
    steps.push(`Erro: ${(err as Error).message}`);
    return NextResponse.json({ ok: false, steps }, { status: 500 });
  }
  return NextResponse.json({ ok: true, steps }, { headers: { "Cache-Control": "no-store" } });
}
