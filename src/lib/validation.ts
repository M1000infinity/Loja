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
export type DeliveryMethod = "standard" | "to_arrange";

export type ReservationInput = {
  name: string;
  instagram: string;
  whatsapp: string;
  /** Entrega padrão (endereço) ou combinar outra forma pelo WhatsApp. */
  deliveryMethod: DeliveryMethod;
  /** Região de Ibirubá escolhida para definir o CEP de referência. */
  deliveryRegion?: string;
  city?: string;
  uf?: string;
  cep?: string;
  /** Observação para a entrega combinada (opcional). */
  deliveryNote?: string;
  // Endereço: obrigatório somente na entrega padrão.
  neighborhood?: string;
  address?: string;
  number?: string;
  complement?: string;
  reference?: string;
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
  if (input.deliveryMethod !== "standard" && input.deliveryMethod !== "to_arrange")
    errors.deliveryMethod = "Escolha como quer receber.";
  if (
    input.deliveryRegion &&
    !["sede", "alfredo-brenner", "santo-antonio", "interior"].includes(
      input.deliveryRegion,
    )
  )
    errors.deliveryRegion = "Escolha uma região válida.";
  if (input.deliveryMethod === "standard") {
    if (input.city !== undefined && input.city.trim().length > 100) errors.city = "Cidade inválida.";
    if (input.uf !== undefined && input.uf.trim() && !/^[A-Za-z]{2}$/.test(input.uf.trim())) errors.uf = "Informe a sigla do estado com duas letras.";
    if (input.cep !== undefined && input.cep.trim() && !/^\d{5}-?\d{3}$/.test(input.cep.trim())) errors.cep = "CEP inválido.";
    if (!input.neighborhood?.trim()) errors.neighborhood = "Informe o bairro.";
    if (!input.address?.trim()) errors.address = "Informe o endereço.";
    if (!input.number?.trim()) errors.number = "Informe o número.";
    if (!input.reference?.trim() || input.reference.trim().length < 5)
      errors.reference = "Informe um ponto de referência.";
  }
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
