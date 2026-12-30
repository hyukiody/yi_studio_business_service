import { Ratelimit, type Duration } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

export interface RateLimitResult {
  success: boolean;
  remaining: number;
}

export interface RateLimiterPort {
  limit(identifier: string): Promise<RateLimitResult>;
  resetForTesting?(): void;
}

const MAX_IN_MEMORY_BUCKETS = 10_000;

function parseWindowMs(window: Duration): number {
  const match = /^(\d+)\s*(ms|s|m|h|d)$/.exec(window.trim());
  if (!match) {
    throw new Error(`Unsupported rate-limit window: ${window}`);
  }
  const value = Number(match[1]);
  const unit = match[2];
  switch (unit) {
    case 'ms':
      return value;
    case 's':
      return value * 1000;
    case 'm':
      return value * 60_000;
    case 'h':
      return value * 3_600_000;
    case 'd':
      return value * 86_400_000;
    default:
      throw new Error(`Unsupported duration unit: ${unit}`);
  }
}

/**
 * Bounded O(1)-eviction in-memory sliding-window rate limiter for local dev & tests.
 */
export class BoundedInMemoryLimiter implements RateLimiterPort {
  private readonly buckets = new Map<string, number[]>();
  private readonly windowMs: number;

  constructor(
    private readonly maxRequests: number,
    window: Duration,
    private readonly maxBuckets: number = MAX_IN_MEMORY_BUCKETS
  ) {
    this.windowMs = parseWindowMs(window);
  }

  async limit(identifier: string): Promise<RateLimitResult> {
    const now = Date.now();
    const cutoff = now - this.windowMs;
    const key = identifier || 'anonymous';

    const existing = (this.buckets.get(key) ?? []).filter((ts) => ts > cutoff);
    if (existing.length >= this.maxRequests) {
      this.buckets.delete(key);
      this.buckets.set(key, existing);
      return { success: false, remaining: 0 };
    }

    existing.push(now);
    this.buckets.delete(key);
    if (this.buckets.size >= this.maxBuckets) {
      const oldestKey = this.buckets.keys().next().value;
      if (oldestKey !== undefined) {
        this.buckets.delete(oldestKey);
      }
    }
    this.buckets.set(key, existing);
    return {
      success: true,
      remaining: Math.max(0, this.maxRequests - existing.length),
    };
  }

  resetForTesting(): void {
    this.buckets.clear();
  }
}

function hasLiveUpstashEnv(): boolean {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim() ?? '';
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim() ?? '';
  if (!url || !token) {
    return false;
  }
  if (
    url === 'string' ||
    token === 'string' ||
    url.includes('ci-placeholder.upstash.io')
  ) {
    return false;
  }
  return url.startsWith('https://');
}

export function createRateLimiter(
  requests: number,
  window: Duration,
  prefix: string
): RateLimiterPort {
  const fallback = new BoundedInMemoryLimiter(requests, window);
  let upstashLimiter: Ratelimit | null = null;

  return {
    async limit(identifier: string): Promise<RateLimitResult> {
      if (hasLiveUpstashEnv()) {
        if (!upstashLimiter) {
          upstashLimiter = new Ratelimit({
            redis: Redis.fromEnv(),
            limiter: Ratelimit.slidingWindow(requests, window),
            analytics: true,
            prefix: `ratelimit:${prefix}:`,
          });
        }
        const res = await upstashLimiter.limit(identifier);
        return { success: res.success, remaining: res.remaining };
      }

      if (
        process.env.NODE_ENV === 'production' &&
        process.env.ALLOW_IN_MEMORY_RATELIMIT !== 'true'
      ) {
        throw new Error(
          'Fail-closed: UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are required in production'
        );
      }

      return fallback.limit(identifier);
    },
    resetForTesting(): void {
      fallback.resetForTesting();
    },
  };
}

/** 5 requests per hour per hashed client IP */
export const contactFormLimiter = createRateLimiter(5, '1 h', 'contact');

/** 100 events per minute per composite IP+session */
export const telemetryLimiter = createRateLimiter(100, '1 m', 'telemetry-session');

/** 300 events per minute per client IP (blocks session-rotation spam) */
export const telemetryIpLimiter = createRateLimiter(300, '1 m', 'telemetry-ip');
