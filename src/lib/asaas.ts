import { safeEqual } from "@/lib/http";

/** Configuração do Asaas (nunca exposta ao navegador). */
export type AsaasConfig = {
  apiKey: string;
  baseUrl: string;
  webhookToken: string;
  environment: "sandbox" | "production";
};

/** Erro da API sem expor chave, headers ou corpo da requisição. */
export class AsaasRequestError extends Error {
  status?: number;
  code: string;
  description?: string;

  constructor(code: string, status?: number, description?: string) {
    super(code);
    this.name = "AsaasRequestError";
    this.code = code;
    this.status = status;
    this.description = description;
  }
}

/** URL pública da API, sem credenciais, para diagnóstico no admin. */
export function safeAsaasBaseUrl(baseUrl: string) {
  try {
    const url = new URL(baseUrl);
    return `${url.origin}${url.pathname}`.replace(/\/$/, "");
  } catch {
    return "URL inválida";
  }
}

export function asaasEnvironment(): "sandbox" | "production" {
  return process.env.ASAAS_ENV?.trim().toLowerCase() === "production"
    ? "production"
    : "sandbox";
}

export function isAsaasConfigured() {
  return !!process.env.ASAAS_API_KEY?.trim();
}

export function getAsaasConfig(): AsaasConfig | null {
  const apiKey = process.env.ASAAS_API_KEY?.trim();
  if (!apiKey) return null;
  const environment = asaasEnvironment();
  const configuredUrl = process.env.ASAAS_API_URL?.trim();
  const baseUrl = (
    configuredUrl ||
    (environment === "production"
      ? "https://api.asaas.com/v3"
      : "https://api-sandbox.asaas.com/v3")
  ).replace(/\/+$/, "");
  return {
    apiKey,
    baseUrl,
    webhookToken: process.env.ASAAS_WEBHOOK_TOKEN?.trim() ?? "",
    environment,
  };
}

/** Webhook configurado (token separado da chave da API). */
export function isAsaasWebhookConfigured() {
  return (process.env.ASAAS_WEBHOOK_TOKEN?.trim().length ?? 0) >= 32;
}

export function verifyAsaasWebhookToken(received: string | null) {
  const expected = process.env.ASAAS_WEBHOOK_TOKEN?.trim() ?? "";
  if (expected.length < 32 || !received) return false;
  return safeEqual(received, expected);
}

type AsaasError = { errors?: { code?: string; description?: string }[] };

/**
 * Cliente HTTP do Asaas. Nunca registra a chave nem o corpo com dados do
 * pagador. Em timeout, não repete criação: a chamada é verificada depois por
 * externalReference para não gerar cobrança duplicada.
 */
export async function asaasRequest<T>(
  path: string,
  init: { method?: "GET" | "POST"; body?: unknown; timeoutMs?: number } = {},
): Promise<T> {
  const config = getAsaasConfig();
  if (!config) throw new Error("ASAAS_NOT_CONFIGURED");

  const res = await fetch(`${config.baseUrl}${path}`, {
    method: init.method ?? "GET",
    headers: {
      access_token: config.apiKey,
      "Content-Type": "application/json",
      Accept: "application/json",
      "User-Agent": "loja-catalogo-reservas/1.0",
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(init.timeoutMs ?? 15_000),
    cache: "no-store",
  });

  if (!res.ok) {
    let code = `HTTP_${res.status}`;
    let description: string | undefined;
    try {
      const data = (await res.json()) as AsaasError;
      code = data.errors?.[0]?.code || code;
      description = data.errors?.[0]?.description?.slice(0, 180);
    } catch {
      /* resposta sem JSON */
    }
    throw new AsaasRequestError(code, res.status, description);
  }

  return (await res.json()) as T;
}

export type AsaasCustomer = { id: string };
export type AsaasPayment = {
  id: string;
  status: string;
  value: number;
  customer?: string;
  billingType?: string;
  externalReference?: string | null;
  checkoutSession?: string | null;
  invoiceUrl?: string | null;
};

export type AsaasCheckout = {
  id: string;
  link?: string;
  status?: string;
  externalReference?: string | null;
};
export type AsaasPixQrCode = {
  encodedImage?: string;
  payload?: string;
  expirationDate?: string;
};

export function onlyDigits(value: string) {
  return value.replace(/\D/g, "");
}

/** Procura cliente existente para evitar cadastros duplicados. */
export async function findAsaasCustomer(input: {
  cpfCnpj: string;
  externalReference: string;
}) {
  const cpfCnpj = onlyDigits(input.cpfCnpj);
  const byRef = await asaasRequest<{ data?: AsaasCustomer[] }>(
    `/customers?externalReference=${encodeURIComponent(input.externalReference)}&limit=1`,
  );
  const existing = byRef.data?.[0];
  if (existing) return existing;
  if (!cpfCnpj) return null;
  const byDocument = await asaasRequest<{ data?: AsaasCustomer[] }>(
    `/customers?cpfCnpj=${encodeURIComponent(cpfCnpj)}&limit=1`,
  );
  return byDocument.data?.[0] ?? null;
}

/** Cria o pagador no Asaas. O CPF/CNPJ é usado apenas nesta chamada. */
export async function createAsaasCustomer(input: {
  name: string;
  cpfCnpj: string;
  mobilePhone: string;
  externalReference: string;
}) {
  const mobile = onlyDigits(input.mobilePhone);
  const mobilePhone =
    mobile.length > 11 && mobile.startsWith("55") ? mobile.slice(-11) : mobile;
  return asaasRequest<AsaasCustomer>("/customers", {
    method: "POST",
    body: {
      name: input.name.slice(0, 100),
      cpfCnpj: onlyDigits(input.cpfCnpj),
      mobilePhone,
      externalReference: input.externalReference,
      notificationDisabled: true,
    },
  });
}

export async function createAsaasPixPayment(input: {
  customerId: string;
  valueCents: number;
  dueDate: string;
  description: string;
  externalReference: string;
}) {
  return asaasRequest<AsaasPayment>("/payments", {
    method: "POST",
    body: {
      customer: input.customerId,
      billingType: "PIX",
      value: Number((input.valueCents / 100).toFixed(2)),
      dueDate: input.dueDate,
      description: input.description.slice(0, 500),
      externalReference: input.externalReference,
    },
  });
}

export async function getAsaasPayment(paymentId: string) {
  return asaasRequest<AsaasPayment>(`/payments/${encodeURIComponent(paymentId)}`);
}

export async function getAsaasPixQrCode(paymentId: string) {
  return asaasRequest<AsaasPixQrCode>(
    `/payments/${encodeURIComponent(paymentId)}/pixQrCode`,
  );
}

export async function findAsaasPaymentByReference(reference: string) {
  const data = await asaasRequest<{ data?: AsaasPayment[] }>(
    `/payments?externalReference=${encodeURIComponent(reference)}&limit=10`,
  );
  return data.data?.find((p) => p.externalReference === reference) ?? null;
}

export function asaasDueDate(daysAhead = 1) {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  return date.toISOString().slice(0, 10);
}

/** Cria uma página de pagamento hospedada pelo Asaas. */
export async function createAsaasCheckout(input: {
  reference: string;
  name: string;
  description: string;
  valueCents: number;
  successUrl: string;
  cancelUrl: string;
  expiredUrl: string;
}) {
  return asaasRequest<AsaasCheckout>("/checkouts", {
    method: "POST",
    body: {
      billingTypes: ["PIX"],
      chargeTypes: ["DETACHED"],
      minutesToExpire: 60,
      externalReference: input.reference,
      callback: {
        successUrl: input.successUrl,
        cancelUrl: input.cancelUrl,
        expiredUrl: input.expiredUrl,
      },
      items: [
        {
          name: input.name.slice(0, 100),
          description: input.description.slice(0, 500),
          quantity: 1,
          value: Number((input.valueCents / 100).toFixed(2)),
        },
      ],
    },
  });
}

/**
 * Testa autenticação e conectividade sem expor a chave. Usado apenas no
 * painel administrativo para diagnosticar ambiente/credencial.
 */
export async function testAsaasConnection() {
  const config = getAsaasConfig();
  if (!config) {
    return {
      configured: false,
      ok: false,
      environment: asaasEnvironment(),
      baseUrl: null as string | null,
      message: "ASAAS_API_KEY não configurada",
    };
  }
  const baseUrl = safeAsaasBaseUrl(config.baseUrl);
  try {
    await asaasRequest<{ data?: unknown[] }>("/payments?limit=1", {
      timeoutMs: 10_000,
    });
    return {
      configured: true,
      ok: true,
      environment: config.environment,
      baseUrl,
      message: "API respondeu com sucesso",
    };
  } catch (error) {
    const err =
      error instanceof AsaasRequestError
        ? error
        : new AsaasRequestError("CONNECTION_ERROR");
    return {
      configured: true,
      ok: false,
      environment: config.environment,
      baseUrl,
      message:
        err.code === "CONNECTION_ERROR"
          ? "Não foi possível conectar à API do Asaas"
          : `${err.code}${err.status ? ` (HTTP ${err.status})` : ""}${
              err.description ? `: ${err.description}` : ""
            }`,
    };
  }
}

/** Lista as cobranças geradas por um Checkout (consulta server-side). */
export async function listAsaasPaymentsByCheckoutSession(checkoutId: string) {
  const data = await asaasRequest<{ data?: AsaasPayment[] }>(
    `/payments?checkoutSession=${encodeURIComponent(checkoutId)}&limit=100`,
  );
  return data.data ?? [];
}
