// Cached content expires after 24 hours. Content writes also refresh the server pages.
export const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

// Review lists change often, so they expire sooner.
export const REVIEW_CACHE_TTL_MS = 5 * 60 * 1000;

// A record is fresh when it has a save time inside the TTL. Old records have no save time.
export function isFresh(
  record: unknown,
  now: number = Date.now(),
  ttlMs: number = CACHE_TTL_MS,
): boolean {
  const cachedAt = (record as { cachedAt?: unknown } | null | undefined)
    ?.cachedAt;
  return typeof cachedAt === "number" && now - cachedAt < ttlMs;
}
