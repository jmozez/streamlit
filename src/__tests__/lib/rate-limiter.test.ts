import { describe, it, expect, beforeEach, vi } from 'vitest';
import { checkRateLimit, getRateLimitHeaders } from '@/lib/rate-limiter';

// rate-limiter.ts is expected to be created; tests validate the contract.

describe('checkRateLimit', () => {
  beforeEach(() => {
    // Reset any in-memory state between tests by using unique IPs
    vi.useFakeTimers();
  });

  it('allows the first request and returns remaining = limit - 1', () => {
    const result = checkRateLimit('192.0.2.1', { limit: 10, windowMs: 60_000 });
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(9);
  });

  it('blocks a request once the limit is reached and remaining is 0', () => {
    const ip = '192.0.2.2';
    const opts = { limit: 3, windowMs: 60_000 };
    checkRateLimit(ip, opts);
    checkRateLimit(ip, opts);
    checkRateLimit(ip, opts);
    const result = checkRateLimit(ip, opts); // 4th — over limit
    expect(result.allowed).toBe(false);
    expect(result.remaining).toBe(0);
  });

  it('allows requests again after the window expires', () => {
    const ip = '192.0.2.3';
    const opts = { limit: 1, windowMs: 60_000 };
    checkRateLimit(ip, opts); // use the single allowed slot
    const blocked = checkRateLimit(ip, opts);
    expect(blocked.allowed).toBe(false);

    // Advance time past the window
    vi.advanceTimersByTime(60_001);
    const afterReset = checkRateLimit(ip, opts);
    expect(afterReset.allowed).toBe(true);
  });

  it('different IPs have independent counters', () => {
    const opts = { limit: 1, windowMs: 60_000 };
    checkRateLimit('10.0.0.1', opts); // exhaust IP A
    const result = checkRateLimit('10.0.0.2', opts); // IP B is independent
    expect(result.allowed).toBe(true);
  });

  it('returns a resetTime value in the future', () => {
    const now = Date.now();
    const result = checkRateLimit('192.0.2.4', { limit: 5, windowMs: 30_000 });
    expect(result.resetTime).toBeGreaterThanOrEqual(now);
  });
});

describe('getRateLimitHeaders', () => {
  it('returns the standard rate-limit header names', () => {
    const headers = getRateLimitHeaders({ limit: 10, remaining: 7, resetTime: Date.now() + 30_000 });
    expect(headers).toHaveProperty('X-RateLimit-Limit');
    expect(headers).toHaveProperty('X-RateLimit-Remaining');
    expect(headers).toHaveProperty('X-RateLimit-Reset');
  });

  it('reflects the correct limit and remaining values', () => {
    const resetTime = Date.now() + 60_000;
    const headers = getRateLimitHeaders({ limit: 20, remaining: 15, resetTime });
    expect(headers['X-RateLimit-Limit']).toBe('20');
    expect(headers['X-RateLimit-Remaining']).toBe('15');
  });

  it('includes Retry-After header when remaining is 0', () => {
    const resetTime = Date.now() + 30_000;
    const headers = getRateLimitHeaders({ limit: 5, remaining: 0, resetTime });
    expect(headers).toHaveProperty('Retry-After');
  });
});
