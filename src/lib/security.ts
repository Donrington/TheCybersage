import type { NextRequest } from 'next/server';

/**
 * Small, dependency-free guards shared by the API routes.
 *
 * The rate limiter keeps its counters in memory, so on serverless hosting each warm instance counts on its own:
 * it stops one client hammering an instance (the realistic abuse of a portfolio), not a distributed attack. For a
 * hard global limit, swap `rateLimit` for a shared store (for example Upstash Redis) without touching the routes.
 */

type Bucket = { hits: number[] };
const buckets = new Map<string, Bucket>();

/** Sliding-window limit. Returns true when the request is allowed. */
export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const b = buckets.get(key) ?? { hits: [] };
  b.hits = b.hits.filter((t) => now - t < windowMs);
  if (b.hits.length >= limit) {
    buckets.set(key, b);
    return false;
  }
  b.hits.push(now);
  buckets.set(key, b);
  // Keep the map from growing without bound on a long-lived instance.
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) if (!v.hits.some((t) => now - t < windowMs)) buckets.delete(k);
  }
  return true;
}

/** Best-effort client address (Vercel sets x-forwarded-for; the first entry is the client). */
export function clientIp(req: NextRequest): string {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return req.headers.get('x-real-ip') ?? 'unknown';
}

/**
 * Only accept browser requests coming from this site. Browsers always send Origin on cross-site POSTs, so this
 * blocks other websites from using the endpoints from their visitors' browsers. Scripts can forge it, which is what
 * the rate limit and the input caps are for.
 */
export function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return false;
  try {
    const o = new URL(origin);
    const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
    return o.host === host;
  } catch {
    return false;
  }
}

/** Escape text for an HTML body or attribute value. */
export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Read a JSON body with a hard size cap (bytes), so an oversized payload is rejected before parsing. */
export async function readJson(req: NextRequest, maxBytes: number): Promise<unknown | null> {
  const declared = Number(req.headers.get('content-length') ?? 0);
  if (declared > maxBytes) return null;
  const text = await req.text();
  if (text.length > maxBytes) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
