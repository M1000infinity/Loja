export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  // Produção sem segredos fortes não deve servir o site.
  const { validateProductionEnv } = await import("@/lib/env");
  const problems = validateProductionEnv();
  if (problems.length > 0) {
    const message = `Configuração insegura em produção:\n- ${problems.join("\n- ")}`;
    console.error(`[boot] ${message}`);
    throw new Error(message);
  }

  try {
    const { ensureSchema } = await import("@/db/migrate");
    await ensureSchema();
  } catch (err) {
    console.warn("[migrate] ignorado:", (err as Error).message);
  }
  try {
    const { syncAdmin } = await import("@/lib/seed");
    await syncAdmin();
  } catch (err) {
    console.warn("[seed] ignorado:", (err as Error).message);
  }
}
