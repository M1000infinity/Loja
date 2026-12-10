/** Valida as variáveis obrigatórias de produção antes de iniciar o app. */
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
    problems.push("ADMIN_PASSWORD está usando uma senha muito comum.");

  const staffEmail = process.env.STAFF_EMAIL?.trim();
  const staffPassword = process.env.STAFF_PASSWORD ?? "";
  if (staffEmail && staffPassword.length < MIN_PASSWORD)
    problems.push(`STAFF_PASSWORD deve ter pelo menos ${MIN_PASSWORD} caracteres.`);
  if (staffEmail && staffEmail === email)
    problems.push("STAFF_EMAIL não pode ser igual ao ADMIN_EMAIL.");

  // Asaas: se uma parte estiver configurada, exige o par completo para não
  // cair silenciosamente no Pix manual.
  const asaasKey = process.env.ASAAS_API_KEY?.trim();
  const asaasWebhook = process.env.ASAAS_WEBHOOK_TOKEN?.trim() ?? "";
  const asaasEnv = process.env.ASAAS_ENV?.trim().toLowerCase();
  if (asaasKey && asaasWebhook.length < 32)
    problems.push("ASAAS_API_KEY exige ASAAS_WEBHOOK_TOKEN com 32+ caracteres.");
  if (!asaasKey && asaasWebhook)
    problems.push("ASAAS_WEBHOOK_TOKEN exige ASAAS_API_KEY.");
  if (asaasKey && asaasEnv && !["sandbox", "production"].includes(asaasEnv))
    problems.push("ASAAS_ENV deve ser 'sandbox' ou 'production'.");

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
