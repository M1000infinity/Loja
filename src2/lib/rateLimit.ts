/**
 * Limitador de taxa em memória, com chave e janela configuráveis.
 *
 * Limitação conhecida: em várias instâncias (ou após reinício) cada processo
 * tem seu próprio contador. Serve como barreira contra abuso trivial; para
 * proteção distribuída real use Redis/Upstash na Railway. Está documentado em
 * SEGURANCA.md para não gerar falsa sensação de proteção.
 */
type Entry = { count: number; reset: number };

const buckets = new Map<string, Map<string, Entry>>();
const MAX_KEYS_PER_BUCKET = 5000;

export type RateLimitResult = {
  limited: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

function prune(map: Map<string, Entry>, now: number) {
  if (map.size <= MAX_KEYS_PER_BUCKET) return;
  for (const [key, entry] of map) {
    if (entry.reset <= now) map.delete(key);
  }
  // Ainda grande: descarta as chaves mais antigas (Map preserva ordem).
  while (map.size > MAX_KEYS_PER_BUCKET) {
    const first = map.keys().next();
    if (first.done) break;
    map.delete(first.value);
  }
}

/** Consulta sem consumir. */
export function checkRateLimit(
  bucket: string,
  key: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  const map = buckets.get(bucket) ?? new Map<string, Entry>();
  buckets.set(bucket, map);
  prune(map, now);
  const entry = map.get(key);
  if (!entry || entry.reset <= now) {
    return { limited: false, remaining: limit, retryAfterSeconds: 0 };
  }
  const remaining = Math.max(0, limit - entry.count);
  return {
    limited: entry.count >= limit,
    remaining,
    retryAfterSeconds: Math.max(1, Math.ceil((entry.reset - now) / 1000)),
  };
}

/** Consome uma tentativa. */
export function hitRateLimit(bucket: string, key: string, windowMs: number): void {
  const now = Date.now();
  const map = buckets.get(bucket) ?? new Map<string, Entry>();
  buckets.set(bucket, map);
  const entry = map.get(key);
  if (!entry || entry.reset <= now) {
    map.set(key, { count: 1, reset: now + windowMs });
  } else {
    entry.count += 1;
  }
  prune(map, now);
}

export function resetRateLimit(bucket: string, key: string) {
  buckets.get(bucket)?.delete(key);
}

export function rateLimitKey(req: Request, suffix?: string) {
  const fwd = req.headers.get("x-forwarded-for");
  const ip = fwd?.split(",")[0]?.trim() || req.headers.get("x-real-ip")?.trim() || "unknown";
  return suffix ? `${ip}:${suffix}` : ip;
}
