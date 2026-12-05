import { AppError } from "./errors";

interface RateBucket {
  timestamps: number[];
}

const buckets = new Map<string, RateBucket>();

export interface RateLimitResult {
  limit: number;
  remaining: number;
  resetSeconds: number;
}

/**
 * In-memory sliding-window rate limiter keyed by route group + IP/user identifier.
 * Enforces API.md quotas to stop credential stuffing and Gemini API quota exhaustion.
 */
export function enforceRateLimit(
  key: string,
  limit: number,
  windowMs = 60_000
): RateLimitResult {
  const now = Date.now();
  const windowStart = now - windowMs;
  const bucket = buckets.get(key) ?? { timestamps: [] };

  bucket.timestamps = bucket.timestamps.filter((ts) => ts > windowStart);

  if (bucket.timestamps.length >= limit) {
    const oldest = bucket.timestamps[0] ?? now;
    const resetSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    throw new AppError(429, "RATE_LIMITED", "Too many requests. Please slow down and retry shortly.", [
      { field: "rate_limit", issue: `Retry after ${resetSeconds}s` },
    ]);
  }

  bucket.timestamps.push(now);
  buckets.set(key, bucket);

  return {
    limit,
    remaining: Math.max(0, limit - bucket.timestamps.length),
    resetSeconds: Math.ceil(windowMs / 1000),
  };
}

export function getClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "127.0.0.1";
  }
  return headers.get("x-real-ip") ?? "127.0.0.1";
}
