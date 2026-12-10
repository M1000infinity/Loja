import { ACCESS_COOKIE, verifyReservationAccess } from "@/lib/session";

/** Validade do link de consulta da reserva: 7 dias. */
export const RESERVATION_ACCESS_MAX_AGE = 60 * 60 * 24 * 7;

/**
 * Descobre o token de acesso da reserva: primeiro na URL (link enviado no
 * WhatsApp), depois no cookie (navegação de volta). O UUID sozinho não vale.
 */
export function reservationAccessFrom(
  id: string,
  urlToken: string | null | undefined,
  cookieToken: string | null | undefined,
): { token: string | null; fromUrl: boolean } {
  if (urlToken && verifyReservationAccess(id, urlToken))
    return { token: urlToken, fromUrl: true };
  if (cookieToken && verifyReservationAccess(id, cookieToken))
    return { token: cookieToken, fromUrl: false };
  return { token: null, fromUrl: false };
}

export { ACCESS_COOKIE };
