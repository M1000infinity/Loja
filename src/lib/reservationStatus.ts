export const RESERVATION_STATUSES = ["pending", "confirmed", "cancelled"] as const;
export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];

/** Transições permitidas. Reabrir venda cancelada exige o admin principal. */
export function canTransition(from: ReservationStatus, to: ReservationStatus, isOwner: boolean) {
  if (from === to) return false;
  if (from === "cancelled") return isOwner && to !== "cancelled";
  return true;
}
