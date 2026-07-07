import 'server-only';

/**
 * In-memory fixed-window rate limiter. Good enough for a single Railway
 * instance (see docs/decisiones.md); would need a shared store (Postgres
 * table or Redis) behind a load balancer with more than one instance.
 */
const hits = new Map<string, { count: number; resetAt: number }>();

// Prevents unbounded growth across many distinct keys over the app's lifetime.
setInterval(
  () => {
    const now = Date.now();
    for (const [key, entry] of hits) {
      if (entry.resetAt <= now) hits.delete(key);
    }
  },
  10 * 60 * 1000,
).unref();

export function checkRateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = hits.get(key);

  if (!entry || entry.resetAt <= now) {
    hits.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (entry.count >= limit) return false;

  entry.count += 1;
  return true;
}
