/**
 * Configuração do Pix automático (cobrança via PSP).
 *
 * Segredos SOMENTE no servidor:
 *   PAYMENT_PROVIDER=asaas     ativa a cobrança dinâmica com webhook
 *   ASAAS_API_KEY=...          chave de API da conta (nunca vai ao navegador)
 *   ASAAS_ENV=sandbox|production
 *   ASAAS_WEBHOOK_TOKEN=...    token enviado pelo Asaas no header
 *                              `asaas-access-token`; valida o webhook (32+)
 *
 * Sem essas variáveis o site continua com o BR Code ESTÁTICO (sem
 * confirmação automática) — nada quebra.
 */
export type PaymentsConfig = {
  provider: "asaas" | "static";
  /** Cobrança dinâmica habilitada e configurada corretamente. */
  enabled: boolean;
  env: "sandbox" | "production";
  apiKey: string;
  webhookToken: string;
  /** Problemas de configuração (aparecem só em log/console do servidor). */
  problems: string[];
};

export function paymentsConfig(): PaymentsConfig {
  const provider = process.env.PAYMENT_PROVIDER === "asaas" ? "asaas" : "static";
  const apiKey = process.env.ASAAS_API_KEY?.trim() ?? "";
  const env = process.env.ASAAS_ENV === "production" ? "production" : "sandbox";
  const webhookToken = process.env.ASAAS_WEBHOOK_TOKEN?.trim() ?? "";

  const problems: string[] = [];
  if (provider === "asaas") {
    if (!apiKey) problems.push("ASAAS_API_KEY ausente.");
    if (webhookToken.length < 32)
      problems.push("ASAAS_WEBHOOK_TOKEN ausente ou com menos de 32 caracteres.");
    // Sandbox em produção não desliga o Pix automático (é o modo de teste
    // recomendado no primeiro deploy); só registra o aviso no log do servidor.
    if (process.env.NODE_ENV === "production" && env === "sandbox")
      console.warn(
        "[payments] ASAAS_ENV=sandbox em produção: cobranças de teste, não reais. Troque para ASAAS_ENV=production quando validar.",
      );
  }

  return {
    provider,
    // O checkout não coleta CPF/CNPJ. Como a API do Asaas exige documento
    // para criar o pagador, o Pix automático não é ativado neste fluxo.
    // O cliente recebe o Pix manual (chave/QR) e combina pelo WhatsApp.
    enabled: false,
    env,
    apiKey,
    webhookToken,
    problems,
  };
}

/** Versão pública (para telas): nunca inclui chave nem token. */
export function paymentsPublicConfig() {
  const c = paymentsConfig();
  return { automatic: c.enabled, provider: c.provider };
}
