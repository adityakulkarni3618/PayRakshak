/**
 * Lightweight per-IP sliding-window rate limiter for Next.js API routes.
 */

const buckets = new Map<string, number[]>();

export function getClientIp(headers: Headers): string {
  const fwd = headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return headers.get("x-real-ip") || "local";
}

export function checkApiRateLimit(
  ip: string,
  bucket: string,
  limit = 30,
  windowMs = 60_000
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const key = `${bucket}:${ip}`;
  const list = (buckets.get(key) || []).filter((ts) => now - ts < windowMs);

  if (list.length >= limit) {
    const oldest = list[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    buckets.set(key, list);
    return { allowed: false, retryAfterSeconds };
  }

  list.push(now);
  buckets.set(key, list);

  // Prevent unbounded growth under varied traffic
  if (buckets.size > 2000) {
    const firstKey = buckets.keys().next().value;
    if (firstKey) buckets.delete(firstKey);
  }

  return { allowed: true, retryAfterSeconds: 0 };
}
