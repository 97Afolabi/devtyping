import { CACHE_TTL_MS, isFresh } from "../../src/lib/data/indexeddb/freshness";

describe("isFresh", () => {
  const now = 1_000_000_000_000;

  it("accepts a record saved inside the TTL", () => {
    expect(isFresh({ cachedAt: now - 1000 }, now)).toBe(true);
  });

  it("rejects a record saved at or after the TTL", () => {
    expect(isFresh({ cachedAt: now - CACHE_TTL_MS }, now)).toBe(false);
    expect(isFresh({ cachedAt: now - CACHE_TTL_MS - 1 }, now)).toBe(false);
  });

  it("rejects a record without a save time", () => {
    expect(isFresh({ title: "old record" }, now)).toBe(false);
    expect(isFresh(undefined, now)).toBe(false);
    expect(isFresh(null, now)).toBe(false);
  });

  it("uses a TTL of 24 hours", () => {
    expect(CACHE_TTL_MS).toBe(86_400_000);
  });
});
