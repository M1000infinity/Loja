import { checkRateLimit, hitRateLimit, resetRateLimit } from "@/lib/rateLimit";
import { clientIp } from "@/lib/http";

/** Limita tentativas de login por IP, sobre o limitador de requisições. */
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
