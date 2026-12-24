import type { IncomingMessage } from "node:http";

/** Allows short bursts up to `size` and `perSecond` on average. */
export class TokenBucket {
  private tokens: number;
  private at: number;

  constructor(
    private readonly size: number,
    private readonly perSecond: number,
    now = Date.now(),
  ) {
    this.tokens = size;
    this.at = now;
  }

  take(now = Date.now()): boolean {
    this.tokens = Math.min(this.size, this.tokens + (Math.max(0, now - this.at) / 1000) * this.perSecond);
    this.at = now;
    if (this.tokens < 1) return false;
    this.tokens--;
    return true;
  }

  isFull(now = Date.now()): boolean {
    return this.tokens + ((now - this.at) / 1000) * this.perSecond >= this.size;
  }
}

/**
 * The address limits are counted by. Each trusted proxy adds the address it saw to the end of X-Forwarded-For,
 * so counting from the end skips whatever the visitor wrote there.
 */
export function clientAddress(req: IncomingMessage, trustedProxies: number): string {
  const direct = req.socket.remoteAddress ?? "unknown";
  if (trustedProxies === 0) return direct;
  const chain = String(req.headers["x-forwarded-for"] ?? "").split(",").map((a) => a.trim()).filter(Boolean);
  return chain.at(-trustedProxies) ?? direct;
}

/** One bucket per key, for example per network address. Full buckets are forgotten so memory stays bounded. */
export class KeyedLimiter {
  private readonly buckets = new Map<string, TokenBucket>();

  constructor(private readonly perMinute: number) {}

  take(key: string, now = Date.now()): boolean {
    if (this.buckets.size > 5000) for (const [k, b] of this.buckets) if (b.isFull(now)) this.buckets.delete(k);
    let bucket = this.buckets.get(key);
    if (!bucket) this.buckets.set(key, (bucket = new TokenBucket(this.perMinute, this.perMinute / 60, now)));
    return bucket.take(now);
  }
}
