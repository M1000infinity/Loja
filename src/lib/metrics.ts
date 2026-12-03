import { and, desc, eq, gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { products, reservationItems, reservations, storeEvents } from "@/db/schema";

function since(days: number) {
  return sql`now() - interval '${sql.raw(String(days))} days'`;
}

export async function getMetrics(days = 30) {
  const start = since(days);

  const [eventRows, reservationRows, topViewed, topAdded, topSold, daily] = await Promise.all([
    db
      .select({ type: storeEvents.type, total: sql<number>`count(*)::int` })
      .from(storeEvents)
      .where(gte(storeEvents.createdAt, start))
      .groupBy(storeEvents.type),
    db
      .select({
        status: reservations.status,
        total: sql<number>`count(*)::int`,
        revenue: sql<number>`coalesce(sum(${reservations.totalCents}), 0)::int`,
      })
      .from(reservations)
      .where(gte(reservations.createdAt, start))
      .groupBy(reservations.status),
    db
      .select({
        id: products.id,
        name: products.name,
        total: sql<number>`count(*)::int`,
      })
      .from(storeEvents)
      .innerJoin(products, eq(storeEvents.productId, products.id))
      .where(and(eq(storeEvents.type, "view_item"), gte(storeEvents.createdAt, start)))
      .groupBy(products.id, products.name)
      .orderBy(desc(sql`count(*)`))
      .limit(8),
    db
      .select({
        id: products.id,
        name: products.name,
        total: sql<number>`count(*)::int`,
      })
      .from(storeEvents)
      .innerJoin(products, eq(storeEvents.productId, products.id))
      .where(and(eq(storeEvents.type, "add_to_cart"), gte(storeEvents.createdAt, start)))
      .groupBy(products.id, products.name)
      .orderBy(desc(sql`count(*)`))
      .limit(8),
    db
      .select({
        id: products.id,
        name: products.name,
        quantity: sql<number>`coalesce(sum(${reservationItems.quantity}), 0)::int`,
        revenue: sql<number>`coalesce(sum(${reservationItems.quantity} * ${reservationItems.unitPriceCents}), 0)::int`,
      })
      .from(reservationItems)
      .innerJoin(reservations, eq(reservationItems.reservationId, reservations.id))
      .innerJoin(products, eq(reservationItems.productId, products.id))
      .where(and(gte(reservations.createdAt, start), eq(reservations.status, "confirmed")))
      .groupBy(products.id, products.name)
      .orderBy(desc(sql`sum(${reservationItems.quantity})`))
      .limit(8),
    db
      .select({
        day: sql<string>`to_char(date_trunc('day', ${storeEvents.createdAt}), 'YYYY-MM-DD')`,
        total: sql<number>`count(*)::int`,
      })
      .from(storeEvents)
      .where(and(eq(storeEvents.type, "reservation_created"), gte(storeEvents.createdAt, start)))
      .groupBy(sql`date_trunc('day', ${storeEvents.createdAt})`)
      .orderBy(sql`date_trunc('day', ${storeEvents.createdAt})`),
  ]);

  const events = Object.fromEntries(eventRows.map((r) => [r.type, Number(r.total)]));
  const byStatus = Object.fromEntries(
    reservationRows.map((r) => [r.status ?? "pending", { count: Number(r.total), revenue: Number(r.revenue) }]),
  );
  const confirmed = byStatus.confirmed ?? { count: 0, revenue: 0 };
  const pending = byStatus.pending ?? { count: 0, revenue: 0 };
  const cancelled = byStatus.cancelled ?? { count: 0, revenue: 0 };

  return {
    days,
    events,
    confirmed,
    pending,
    cancelled,
    averageTicket: confirmed.count > 0 ? Math.round(confirmed.revenue / confirmed.count) : 0,
    viewToCart: events.view_item ? Math.round(((events.add_to_cart ?? 0) / events.view_item) * 1000) / 10 : 0,
    cartToReservation: events.add_to_cart
      ? Math.round(((events.reservation_created ?? 0) / events.add_to_cart) * 1000) / 10
      : 0,
    topViewed: topViewed.map((r) => ({ ...r, total: Number(r.total) })),
    topAdded: topAdded.map((r) => ({ ...r, total: Number(r.total) })),
    topSold: topSold.map((r) => ({ ...r, quantity: Number(r.quantity), revenue: Number(r.revenue) })),
    daily: daily.map((r) => ({ day: r.day, total: Number(r.total) })),
  };
}
