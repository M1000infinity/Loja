import { paymentsConfig } from "@/lib/payments/config";

/**
 * Cliente mínimo da API do Asaas (v3), apenas o necessário para Pix:
 * cliente → cobrança → QR Code → consulta de status.
 *
 * A escolha do Asaas se deve a um requisito real da loja: receber com CPF
 * (pessoa física). A API Pix do Inter, por exemplo, é liberada somente para
 * conta PJ (CNPJ).
 *
 * Segurança: a chave fica só no servidor, nunca é devolvida ao cliente.
 * Toda chamada tem timeout; erro do provedor não derruba a reserva.
 */

const TIMEOUT_MS = 12_000;

export type AsaasResult<T> = { ok: true; data: T } | { ok: false; error: string; status?: number };

function baseUrl() {
  return paymentsConfig().env === "production"
    ? "https://api.asaas.com/v3"
    : "https://api-sandbox.asaas.com/v3";
}

async function request<T>(
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<AsaasResult<T>> {
  const { apiKey } = paymentsConfig();
  if (!apiKey) return { ok: false, error: "ASAAS_API_KEY ausente." };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${baseUrl()}${path}`, {
      method: init.method ?? "GET",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        access_token: apiKey,
        "User-Agent": "LojaSite/1.0",
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
      signal: controller.signal,
      cache: "no-store",
    });
    const text = await res.text();
    const data = text ? JSON.parse(text) : {};
    if (!res.ok) {
      const description =
        data?.errors?.[0]?.description ??
        data?.errors?.[0]?.code ??
        `HTTP ${res.status}`;
      return { ok: false, error: String(description).slice(0, 300), status: res.status };
    }
    return { ok: true, data: data as T };
  } catch (err) {
    const message = (err as Error).name === "AbortError" ? "Tempo esgotado no provedor." : (err as Error).message;
    return { ok: false, error: message.slice(0, 300) };
  } finally {
    clearTimeout(timer);
  }
}

export type AsaasCustomer = { id: string };

/** Cria o pagador no provedor. Não envia e-mail: a loja não coleta esse dado. */
export function createCustomer(input: {
  name: string;
  cpfCnpj: string;
  externalReference: string;
}) {
  return request<AsaasCustomer>("/customers", {
    method: "POST",
    body: {
      name: input.name,
      cpfCnpj: input.cpfCnpj,
      externalReference: input.externalReference,
      notificationDisabled: true,
    },
  });
}

export type AsaasPayment = {
  id: string;
  status: string;
  invoiceUrl?: string;
  externalReference?: string;
};

export function createPixPayment(input: {
  customer: string;
  valueCents: number;
  dueDate: string;
  externalReference: string;
  description: string;
}) {
  return request<AsaasPayment>("/payments", {
    method: "POST",
    body: {
      customer: input.customer,
      billingType: "PIX",
      value: Number((input.valueCents / 100).toFixed(2)),
      dueDate: input.dueDate,
      description: input.description.slice(0, 500),
      externalReference: input.externalReference,
    },
  });
}

export type AsaasPixQrCode = {
  encodedImage: string;
  payload: string;
  expirationDate?: string;
};

export function getPixQrCode(paymentId: string) {
  return request<AsaasPixQrCode>(`/payments/${encodeURIComponent(paymentId)}/pixQrCode`);
}

export function getPayment(paymentId: string) {
  return request<AsaasPayment>(`/payments/${encodeURIComponent(paymentId)}`);
}

/** 'YYYY-MM-DD' de hoje (fuso da loja). */
export function todayIso() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}
