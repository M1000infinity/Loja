import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { reservations } from "@/db/schema";
import { requestBaseUrl } from "@/lib/adminUrl";
import { ACCESS_COOKIE, reservationAccessFrom } from "@/lib/reservation";
import { RESERVATION_ACCESS_MAX_AGE } from "@/lib/reservation";
import { signReservationAccess } from "@/lib/session";
import { createAutomaticPixForReservation, isAutomaticPixAvailable } from "@/lib/payments";

export const dynamic = "force-dynamic";

/** Gera (ou reutiliza) o Checkout de uma reserva já criada, sem nova baixa. */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "Reserva inválida." }, { status: 400 });
  }

  const url = new URL(req.url);
  const cookieHeader = req.headers.get("cookie") ?? "";
  const cookieToken = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${ACCESS_COOKIE}=`))
    ?.slice(ACCESS_COOKIE.length + 1);
  const access = reservationAccessFrom(
    id,
    url.searchParams.get("t"),
    cookieToken ? decodeURIComponent(cookieToken) : null,
  );
  if (!access.token) {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const [reservation] = await db
    .select()
    .from(reservations)
    .where(eq(reservations.id, id))
    .limit(1);
  if (!reservation) {
    return NextResponse.json({ error: "Reserva não encontrada." }, { status: 404 });
  }
  if (
    reservation.paymentMethod !== "pix" ||
    reservation.status === "cancelled" ||
    reservation.paymentStatus === "paid" ||
    reservation.paymentStatus === "paid_after_cancel"
  ) {
    return NextResponse.redirect(
      `${requestBaseUrl(req)}/reserva/${id}?t=${encodeURIComponent(access.token)}`,
      303,
    );
  }
  if (!isAutomaticPixAvailable()) {
    return NextResponse.json(
      { error: "Pix automático não está configurado." },
      { status: 503 },
    );
  }

  if (reservation.asaasCheckoutUrl) {
    return NextResponse.redirect(reservation.asaasCheckoutUrl, 303);
  }

  const exp = Math.floor(Date.now() / 1000) + RESERVATION_ACCESS_MAX_AGE;
  const freshToken = signReservationAccess(id, exp);
  const reservationUrl = `/reserva/${id}?t=${encodeURIComponent(freshToken)}`;
  const base = requestBaseUrl(req);
  const result = await createAutomaticPixForReservation({
    reservationId: id,
    totalCents: reservation.totalCents,
    description: `Reserva ${id.slice(0, 8).toUpperCase()}`,
    successUrl: `${base}${reservationUrl}`,
    cancelUrl: `${base}${reservationUrl}`,
    expiredUrl: `${base}${reservationUrl}`,
  });

  if (result.status === "pending" && result.checkoutUrl) {
    return NextResponse.redirect(result.checkoutUrl, 303);
  }
  return NextResponse.redirect(
    `${base}/reserva/${id}?t=${encodeURIComponent(access.token)}&erro=checkout`,
    303,
  );
}
