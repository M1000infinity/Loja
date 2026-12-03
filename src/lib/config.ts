import { parseMoneyToCents } from "@/lib/validation";

/** Cidade/UF usados apenas como referência visual da loja. */
export const DELIVERY_CEP = "";
export const DELIVERY_UF = "RS";

export function formatCep(digits: string) {
  return digits.length === 8 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
}

/**
 * Configurações "escondidas" (variáveis de ambiente), lidas só no servidor.
 *
 *  WHATSAPP_NUMBER  número da loja (ex.: 5554999999999)
 *  STORE_NAME       nome exibido no site (padrão: "Loja")
 *  PIX_KEY          chave Pix exibida após a reserva (opcional)
 *  DELIVERY_CITY    cidade/região exibida (padrão: Ibirubá)
 *  DELIVERY_FEE     taxa de entrega em R$ (padrão: 0)
 *  DELIVERY_DAYS    prazo em dias (padrão: 1)
 *
 * A entrega é combinada com o cliente pelo WhatsApp. Não há CEP obrigatório.
 */
export function getSettings() {
  const raw = (process.env.WHATSAPP_NUMBER ?? "").replace(/\D/g, "");
  const whatsapp =
    raw.length >= 10 ? (raw.length <= 11 ? `55${raw}` : raw) : null;

  const fee = parseMoneyToCents(process.env.DELIVERY_FEE ?? "") ?? 0;
  const days = parseInt(process.env.DELIVERY_DAYS ?? "", 10);

  return {
    storeName: process.env.STORE_NAME?.trim() || "Loja",
    whatsapp,
    pixKey: process.env.PIX_KEY?.trim() || null,
    delivery: {
      cep: DELIVERY_CEP,
      cepFormatted: formatCep(DELIVERY_CEP),
      uf: DELIVERY_UF,
      city: process.env.DELIVERY_CITY?.trim() || "Ibirubá",
      feeCents: fee,
      days: Number.isFinite(days) && days > 0 ? days : 1,
    },
  };
}

export type Settings = ReturnType<typeof getSettings>;

export function whatsappUrl(number: string, text?: string) {
  return `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
