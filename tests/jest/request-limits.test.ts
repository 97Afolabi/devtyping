import {
  checkRateLimit,
  InvalidJsonError,
  PayloadTooLargeError,
  readJsonBody,
  resetRateLimits,
} from "../../src/lib/server/request-limits";

const jsonRequest = (body: string, headers: Record<string, string> = {}) =>
  new Request("http://localhost", { method: "POST", body, headers });

describe("readJsonBody", () => {
  it("parses a small JSON body", async () => {
    await expect(readJsonBody(jsonRequest('{"a":1}'))).resolves.toEqual({
      a: 1,
    });
  });

  it("rejects a body over the limit", async () => {
    await expect(
      readJsonBody(jsonRequest(JSON.stringify({ text: "x".repeat(200) })), 100),
    ).rejects.toBeInstanceOf(PayloadTooLargeError);
  });

  it("rejects a declared length over the limit before reading", async () => {
    await expect(
      readJsonBody(jsonRequest("{}", { "content-length": "999999" })),
    ).rejects.toBeInstanceOf(PayloadTooLargeError);
  });

  it("rejects invalid JSON", async () => {
    await expect(readJsonBody(jsonRequest("{nope"))).rejects.toBeInstanceOf(
      InvalidJsonError,
    );
  });
});

describe("checkRateLimit", () => {
  beforeEach(() => resetRateLimits());

  it("allows requests up to the limit", () => {
    for (let i = 0; i < 3; i += 1) {
      expect(checkRateLimit("k", { limit: 3, now: 1000 })).toEqual({
        ok: true,
      });
    }
  });

  it("blocks the next request and reports the wait", () => {
    for (let i = 0; i < 3; i += 1) checkRateLimit("k", { limit: 3, now: 0 });

    expect(
      checkRateLimit("k", { limit: 3, windowMs: 60_000, now: 10_000 }),
    ).toEqual({
      ok: false,
      retryAfterSeconds: 50,
    });
  });

  it("starts a new window after the time passes", () => {
    for (let i = 0; i < 3; i += 1) checkRateLimit("k", { limit: 3, now: 0 });

    expect(
      checkRateLimit("k", { limit: 3, windowMs: 60_000, now: 60_000 }),
    ).toEqual({
      ok: true,
    });
  });

  it("counts each key on its own", () => {
    for (let i = 0; i < 3; i += 1) checkRateLimit("a", { limit: 3, now: 0 });

    expect(checkRateLimit("b", { limit: 3, now: 0 })).toEqual({ ok: true });
  });
});
