import { isValidDocument } from "@/lib/cpf";

export const INSTAGRAM_RE = /^@?[a-zA-Z0-9._]{3,30}$/;

export const onlyDigits = (v: string) => v.replace(/\D/g, "");

/** Converte "1.250,50", "50,5" ou "50.5" em centavos. Retorna null se inválido. */
export function parseMoneyToCents(value: string): number | null {
  let s = value.trim().replace(/^R\$\s*/i, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(parseFloat(s) * 100);
}

export type PaymentMethod = "pix" | "cash";

export type ReservationInput = {
  name: string;
  instagram: string;
  whatsapp: string;
  /** CPF (ou CNPJ) — obrigatório quando o Pix automático está ativo. */
  document?: string;
  neighborhood: string;
  address: string;
  number: string;
  complement?: string;
  reference: string;
  paymentMethod: PaymentMethod;
  changeFor?: string;
};

/**
 * Validação compartilhada entre cliente e servidor.
 * CEP, cidade e UF não são validados aqui: são fixos e definidos no servidor.
 */
export function validateReservation(
  input: ReservationInput,
  options: { requireDocument?: boolean } = {},
) {
  const errors: Record<string, string> = {};
  if (!input.name?.trim() || input.name.trim().length < 2)
    errors.name = "Informe seu nome.";
  if (!INSTAGRAM_RE.test(input.instagram?.trim() ?? ""))
    errors.instagram = "Instagram inválido (ex.: @usuario).";
  const wa = onlyDigits(input.whatsapp ?? "");
  if (wa.length < 10 || wa.length > 13) errors.whatsapp = "WhatsApp inválido.";
  if (!input.neighborhood?.trim()) errors.neighborhood = "Informe o bairro.";
  if (!input.address?.trim()) errors.address = "Informe o endereço.";
  if (!input.number?.trim()) errors.number = "Informe o número.";
  if (!input.reference?.trim() || input.reference.trim().length < 5)
    errors.reference = "Informe um ponto de referência.";
  if (options.requireDocument) {
    if (!isValidDocument(input.document ?? ""))
      errors.document = "Informe um CPF válido.";
  }
  if (input.paymentMethod !== "pix" && input.paymentMethod !== "cash")
    errors.paymentMethod = "Selecione a forma de pagamento.";
  if (input.paymentMethod === "cash" && input.changeFor?.trim()) {
    if (parseMoneyToCents(input.changeFor) === null)
      errors.changeFor = "Valor inválido.";
  }
  return errors;
}
