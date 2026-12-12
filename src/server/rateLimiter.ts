import type express from 'express';

export interface RateLimiterOptions {
  windowMs?: number;
  maxRequests?: number;
  maxEntries?: number;
  nowFn?: () => number;
}

interface CounterEntry {
  count: number;
  resetAt: number;
}

/**
 * Hardened in-memory sliding-window IP rate limiter.
 * - Enforces a strict upper bound (`maxEntries`) to prevent memory exhaustion under IP spoofing / floods.
 * - Emits standard `Retry-After` (seconds) and `X-RateLimit-*` response headers.
 * - Uses Express `req.ip` (which only honors `X-Forwarded-For` when `app.set('trust proxy', ...)` is explicitly configured).
 */
export function createRateLimiter(options: RateLimiterOptions = {}) {
  const windowMs = options.windowMs ?? 60_000;
  const maxRequests = options.maxRequests ?? 30;
  const maxEntries = options.maxEntries ?? 5_000;
  const nowFn = options.nowFn ?? (() => Date.now());
  const counters = new Map<string, CounterEntry>();

  const pruneIfNeeded = (now: number) => {
    if (counters.size < maxEntries) return;
    // First remove expired entries
    for (const [key, entry] of counters.entries()) {
      if (now >= entry.resetAt) {
        counters.delete(key);
      }
    }
    // If still at/above cap, evict oldest entries (Map preserves insertion order)
    while (counters.size >= maxEntries) {
      const oldestKey = counters.keys().next().value;
      if (oldestKey === undefined) break;
      counters.delete(oldestKey);
    }
  };

  const middleware: express.RequestHandler = (req, res, next) => {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = nowFn();

    const existing = counters.get(ip);
    if (!existing || now >= existing.resetAt) {
      if (existing) {
        counters.delete(ip);
      }
      pruneIfNeeded(now);
      const resetAt = now + windowMs;
      counters.set(ip, { count: 1, resetAt });
      res.setHeader('X-RateLimit-Limit', String(maxRequests));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxRequests - 1)));
      return next();
    }

    if (existing.count >= maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.setHeader('X-RateLimit-Limit', String(maxRequests));
      res.setHeader('X-RateLimit-Remaining', '0');
      return res.status(429).json({
        success: false,
        error: `Zu viele Anfragen. Bitte in ${retryAfterSec} Sekunden erneut versuchen.`,
        retryAfterSeconds: retryAfterSec,
      });
    }

    existing.count += 1;
    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxRequests - existing.count)));
    return next();
  };

  return {
    middleware,
    getTrackedCount: () => counters.size,
    reset: () => counters.clear(),
  };
}
