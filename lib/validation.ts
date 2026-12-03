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
  /** Observação para combinar a entrega (opcional). */
  deliveryNote?: string;
  paymentMethod: PaymentMethod;
  changeFor?: string;
};

/** Validação compartilhada entre cliente e servidor. */
export function validateReservation(input: ReservationInput) {
  const errors: Record<string, string> = {};
  if (!input.name?.trim() || input.name.trim().length < 2)
    errors.name = "Informe seu nome.";
  if (!INSTAGRAM_RE.test(input.instagram?.trim() ?? ""))
    errors.instagram = "Instagram inválido (ex.: @usuario).";
  const wa = onlyDigits(input.whatsapp ?? "");
  if (wa.length < 10 || wa.length > 13) errors.whatsapp = "WhatsApp inválido.";
  if ((input.deliveryNote ?? "").length > 500)
    errors.deliveryNote = "A observação deve ter até 500 caracteres.";
  if (input.paymentMethod !== "pix" && input.paymentMethod !== "cash")
    errors.paymentMethod = "Selecione a forma de pagamento.";
  if (input.paymentMethod === "cash" && input.changeFor?.trim()) {
    if (parseMoneyToCents(input.changeFor) === null)
      errors.changeFor = "Valor inválido.";
  }
  return errors;
}
