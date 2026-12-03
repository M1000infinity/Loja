import { db } from "@/db";
import { storeEvents } from "@/db/schema";

export const STORE_EVENT_TYPES = [
  "view_item",
  "add_to_cart",
  "begin_checkout",
  "whatsapp_click",
  "reservation_created",
] as const;

export type StoreEventType = (typeof STORE_EVENT_TYPES)[number];

/** Registro interno, sem dados pessoais. Falhas não afetam a loja. */
export async function trackServerEvent(
  type: StoreEventType,
  options: { productId?: string | null; valueCents?: number | null } = {},
) {
  try {
    await db.insert(storeEvents).values({
      type,
      productId: options.productId ?? null,
      valueCents:
        typeof options.valueCents === "number" && Number.isFinite(options.valueCents)
          ? Math.max(0, Math.round(options.valueCents))
          : null,
    });
  } catch {
    /* métricas não podem quebrar a operação */
  }
}
