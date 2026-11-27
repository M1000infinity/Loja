export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const { seedIfEmpty } = await import("@/lib/seed");
    await seedIfEmpty();
  } catch (err) {
    console.warn("[seed] ignorado:", (err as Error).message);
  }
}
