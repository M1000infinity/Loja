export type DiscountInfo = {
  /** Preço anterior válido para exibição. */
  compareAtCents: number;
  /** Valor economizado por unidade. */
  savingsCents: number;
  /** Percentual de desconto arredondado. */
  percent: number;
};

/**
 * Só retorna desconto quando o preço anterior existe e é maior que o atual.
 * Assim a loja nunca exibe um "De/Por" falso ou invertido.
 */
export function discountInfo(
  priceCents: number,
  compareAtCents?: number | null,
): DiscountInfo | null {
  const compare = Number(compareAtCents);
  if (!Number.isFinite(compare) || compare <= priceCents || priceCents < 0) {
    return null;
  }
  const savingsCents = compare - priceCents;
  return {
    compareAtCents: compare,
    savingsCents,
    percent: Math.max(1, Math.round((savingsCents / compare) * 100)),
  };
}

/** Soma a economia por unidade de uma lista de itens. */
export function totalSavings(
  items: { priceCents: number; compareAtCents?: number | null; quantity: number }[],
) {
  return items.reduce((sum, item) => {
    const info = discountInfo(item.priceCents, item.compareAtCents);
    return sum + (info ? info.savingsCents * item.quantity : 0);
  }, 0);
}
