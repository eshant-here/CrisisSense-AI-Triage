import { NextResponse } from "next/server";
import { AppError } from "./errors";

interface RateBucket {
  timestamps: number[];
}

const buckets = new Map<string, RateBucket>();
const MAX_BUCKETS = 5000;

export interface RateLimitResult {
  limit: number;
  remaining: number;
  resetSeconds: number;
}

function pruneExpiredBuckets(now: number, windowMs: number): void {
  const cutoff = now - windowMs;
  for (const [key, bucket] of buckets.entries()) {
    const latest = bucket.timestamps[bucket.timestamps.length - 1] ?? 0;
    if (latest <= cutoff) {
      buckets.delete(key);
    }
  }
  // Evict oldest keys if an IP-spray exceeds the cap
  if (buckets.size >= MAX_BUCKETS) {
    const excess = buckets.size - MAX_BUCKETS + 1;
    let removed = 0;
    for (const key of buckets.keys()) {
      buckets.delete(key);
      removed += 1;
      if (removed >= excess) break;
    }
  }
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

  if (buckets.size >= 500) {
    pruneExpiredBuckets(now, windowMs);
  }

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

/**
 * Optional distributed sliding-window rate limiter backed by Upstash Redis REST API.
 * Automatically falls back to the in-memory limiter if Upstash env vars are unset or unreachable.
 */
export async function enforceRateLimitDistributed(
  key: string,
  limit: number,
  windowMs = 60_000
): Promise<RateLimitResult> {
  const restUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const restToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!restUrl || !restToken) {
    return enforceRateLimit(key, limit, windowMs);
  }

  const windowBucket = Math.floor(Date.now() / windowMs);
  const redisKey = `cs:rl:${key}:${windowBucket}`;
  const ttlSeconds = Math.max(1, Math.ceil(windowMs / 1000));
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1500);

  try {
    const res = await fetch(`${restUrl.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${restToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", redisKey],
        ["EXPIRE", redisKey, String(ttlSeconds), "NX"],
      ]),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      return enforceRateLimit(key, limit, windowMs);
    }

    const json = (await res.json()) as Array<{ result?: number }>;
    const count = Number(json[0]?.result ?? 0);
    if (!Number.isFinite(count) || count <= 0) {
      return enforceRateLimit(key, limit, windowMs);
    }

    if (count > limit) {
      throw new AppError(429, "RATE_LIMITED", "Too many requests. Please slow down and retry shortly.", [
        { field: "rate_limit", issue: `Retry after ${ttlSeconds}s` },
      ]);
    }

    return {
      limit,
      remaining: Math.max(0, limit - count),
      resetSeconds: ttlSeconds,
    };
  } catch (err) {
    clearTimeout(timer);
    if (err instanceof AppError) throw err;
    return enforceRateLimit(key, limit, windowMs);
  }
}

export function withRateLimitHeaders(response: NextResponse, rl: RateLimitResult): NextResponse {
  response.headers.set("X-RateLimit-Limit", String(rl.limit));
  response.headers.set("X-RateLimit-Remaining", String(rl.remaining));
  response.headers.set("X-RateLimit-Reset", String(rl.resetSeconds));
  return response;
}

export function getClientIp(headers: Headers): string {
  // Prefer proxy-set x-real-ip, or rightmost non-empty x-forwarded-for hop appended by edge proxy
  const realIp = headers.get("x-real-ip")?.trim();
  const forwarded = headers.get("x-forwarded-for");
  const candidate =
    realIp ||
    (forwarded
      ? forwarded
          .split(",")
          .map((part) => part.trim())
          .filter(Boolean)
          .at(-1)
      : undefined) ||
    "127.0.0.1";

  return candidate.replace(/[^a-fA-F0-9.:]/g, "").slice(0, 64) || "127.0.0.1";
}
