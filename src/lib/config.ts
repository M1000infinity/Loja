import { parseMoneyToCents } from "@/lib/validation";

/** CEP padrão da entrega. O cliente pode escolher outra forma pelo WhatsApp. */
export const DELIVERY_CEP = "98200000";
export const DELIVERY_UF = "RS";

export function formatCep(digits: string) {
  return digits.length === 8 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
}

/**
 * Configurações "escondidas" (variáveis de ambiente), lidas só no servidor.
 *
 *  WHATSAPP_NUMBER  número da loja (ex.: 5554999999999)
 *  STORE_NAME       nome exibido no site (padrão: "Loja")
 *  PIX_KEY          legado/opcional; não é exibida no site
 *  DELIVERY_CITY    cidade da entrega padrão (padrão: Ibirubá)
 *  DELIVERY_CEP      CEP da entrega padrão (padrão: 98200000)
 *  DELIVERY_DAYS    prazo estimado da entrega padrão em dias (padrão: 1)
 *
 * O cliente escolhe entre a entrega padrão e combinar outra forma pelo
 * WhatsApp. O checkout não pede CPF/CNPJ; no Pix automático, os dados do
 * pagador são informados diretamente na página segura do Asaas.
 */
export function getSettings() {
  const raw = (process.env.WHATSAPP_NUMBER ?? "").replace(/\D/g, "");
  const whatsapp =
    raw.length >= 10 ? (raw.length <= 11 ? `55${raw}` : raw) : null;

  const days = parseInt(process.env.DELIVERY_DAYS ?? "", 10);

  return {
    storeName: process.env.STORE_NAME?.trim() || "Loja",
    whatsapp,
    delivery: {
      cep: DELIVERY_CEP,
      cepFormatted: formatCep(DELIVERY_CEP),
      uf: DELIVERY_UF,
      city: process.env.DELIVERY_CITY?.trim() || "Ibirubá",
      feeCents: 0,
      days: Number.isFinite(days) && days > 0 ? days : 1,
    },
  };
}

export type Settings = ReturnType<typeof getSettings>;

export function whatsappUrl(number: string, text?: string) {
  return `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
