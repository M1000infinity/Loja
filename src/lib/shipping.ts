import { getSettings } from "@/lib/config";
import { onlyDigits } from "@/lib/validation";

/**
 * Só existe uma área de entrega (CEP fixo). Qualquer outro CEP é recusado.
 * Sem API externa.
 */
export function calcShipping(cep: string): {
  valor_cents: number;
  prazo_dias: number;
} | null {
  const { delivery } = getSettings();
  if (onlyDigits(cep) !== delivery.cep) return null;
  return { valor_cents: delivery.feeCents, prazo_dias: delivery.days };
}
