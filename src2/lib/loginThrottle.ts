import { checkRateLimit, hitRateLimit, resetRateLimit } from "@/lib/rateLimit";
import { clientIp } from "@/lib/security";

/**
 * Limitador de tentativas de login por IP, construído sobre `rateLimit.ts`.
 * Em memória por processo — ver SEGURANCA.md para a limitação conhecida.
 */
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;
const BUCKET = "admin-login";

export { clientIp };

export function isRateLimited(ip: string): boolean {
  return checkRateLimit(BUCKET, ip, MAX_ATTEMPTS, WINDOW_MS).limited;
}

export function recordFailure(ip: string) {
  hitRateLimit(BUCKET, ip, WINDOW_MS);
}

export function clearFailures(ip: string) {
  resetRateLimit(BUCKET, ip);
}
