"use strict";

const buckets = new Map();

function cleanup(now) {
  if (buckets.size < 500) return;
  for (const [key, entry] of buckets.entries()) {
    if (!entry || entry.reset <= now) buckets.delete(key);
  }
}

function hitRateLimit(key, limit, windowMs) {
  const now = Date.now();
  cleanup(now);
  const current = buckets.get(key);
  if (!current || current.reset <= now) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    return { limited: false, remaining: limit - 1, reset: now + windowMs };
  }
  current.count += 1;
  return {
    limited: current.count > limit,
    remaining: Math.max(0, limit - current.count),
    reset: current.reset
  };
}

function resetRateLimits() {
  buckets.clear();
}

module.exports = {
  hitRateLimit,
  resetRateLimits
};
