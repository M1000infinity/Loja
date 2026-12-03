/**
 * Configuração de produção.
 *
 * Em produção o app se recusa a iniciar/rodar de forma insegura:
 *  - sem SESSION_SECRET forte, assinaturas de sessão seriam forjáveis;
 *  - sem ADMIN_EMAIL/ADMIN_PASSWORD fortes, o seed cairia em credenciais
 *    conhecidas (admin@example.com / admin123).
 */
const MIN_PASSWORD = 12;

export function validateProductionEnv(): string[] {
  if (process.env.NODE_ENV !== "production") return [];
  const problems: string[] = [];

  const secret = process.env.SESSION_SECRET?.trim();
  if (!secret || secret.length < 32)
    problems.push("SESSION_SECRET ausente ou com menos de 32 caracteres.");

  const email = process.env.ADMIN_EMAIL?.trim();
  if (!email) problems.push("ADMIN_EMAIL não configurado.");

  const password = process.env.ADMIN_PASSWORD ?? "";
  if (password.length < MIN_PASSWORD)
    problems.push(`ADMIN_PASSWORD deve ter pelo menos ${MIN_PASSWORD} caracteres.`);
  if (["admin123", "admin", "123456", "senha123", "password"].includes(password))
    problems.push("ADMIN_PASSWORD está usando uma senha padrão conhecida.");

  const staffEmail = process.env.STAFF_EMAIL?.trim();
  const staffPassword = process.env.STAFF_PASSWORD ?? "";
  if (staffEmail && staffPassword.length < MIN_PASSWORD)
    problems.push(`STAFF_PASSWORD deve ter pelo menos ${MIN_PASSWORD} caracteres.`);
  if (staffEmail && staffEmail === email)
    problems.push("STAFF_EMAIL não pode ser igual ao ADMIN_EMAIL.");

  // Recomendado, mas não bloqueia: chave Pix é opcional.
  return problems;
}

export function assertProductionReady() {
  if (process.env.NODE_ENV !== "production") return;
  const problems = validateProductionEnv();
  if (problems.length > 0)
    throw new Error(
      `Configuração insegura em produção:\n- ${problems.join("\n- ")}`,
    );
}
