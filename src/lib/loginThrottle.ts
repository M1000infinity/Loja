/**
 * Limite de tentativas de login por IP (em memória).
 * Protege contra força bruta sem exigir serviço externo.
 */
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 15;

const attempts = new Map<string, { count: number; reset: number }>();

export function clientIp(req: Request) {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

export function isRateLimited(ip: string): boolean {
  const entry = attempts.get(ip);
  if (!entry) return false;
  if (entry.reset < Date.now()) {
    attempts.delete(ip);
    return false;
  }
  return entry.count >= MAX_ATTEMPTS;
}

export function recordFailure(ip: string) {
  const now = Date.now();
  const entry = attempts.get(ip);
  if (!entry || entry.reset < now) {
    attempts.set(ip, { count: 1, reset: now + WINDOW_MS });
    return;
  }
  entry.count += 1;
}

export function clearFailures(ip: string) {
  attempts.delete(ip);
}
