export type StockLike = {
  stockStatus?: string | null;
  stockQuantity?: number | null;
};

/** Quantidade vendável (nunca negativa, sempre inteira). */
export function stockQuantity(product: StockLike): number {
  const n = Math.floor(Number(product.stockQuantity ?? 0));
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

/** Pode ser colocado no carrinho/reservado. */
export function canPurchase(product: StockLike): boolean {
  return product.stockStatus !== "sold_out" && stockQuantity(product) > 0;
}

/** Rótulo exibido na loja, já considerando a quantidade. */
export function stockLabel(product: StockLike): string {
  if (!canPurchase(product)) return "Esgotado";
  return product.stockStatus === "preorder" ? "Em breve" : "Disponível";
}

/** Chave de estilo do selo. */
export function stockBadge(product: StockLike): "available" | "preorder" | "sold_out" {
  if (!canPurchase(product)) return "sold_out";
  return product.stockStatus === "preorder" ? "preorder" : "available";
}

/**
 * Estoque conhecido no carrinho. Itens salvos por versões antigas não têm
 * `stockQuantity`; nesse caso o valor é desconhecido (null), não zero.
 */
export function knownStockQuantity(item: { stockQuantity?: number | null }): number | null {
  const raw = item.stockQuantity;
  if (raw === null || raw === undefined || !Number.isFinite(Number(raw))) return null;
  return Math.max(0, Math.floor(Number(raw)));
}
