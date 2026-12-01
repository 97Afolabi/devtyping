import { computeContentHash } from "../../src/lib/server/content-hash";

describe("computeContentHash", () => {
  const code = "def add(a, b):\n  return a + b";

  it("returns a 64 character hex string", () => {
    expect(computeContentHash(code)).toMatch(/^[0-9a-f]{64}$/);
  });

  it("gives the same hash for the same text", () => {
    expect(computeContentHash(code)).toBe(computeContentHash(code));
  });

  it("ignores CRLF line endings", () => {
    expect(computeContentHash(code.replaceAll("\n", "\r\n"))).toBe(
      computeContentHash(code),
    );
  });

  it("ignores trailing whitespace on each line", () => {
    expect(computeContentHash("def add(a, b):  \n  return a + b\t")).toBe(
      computeContentHash(code),
    );
  });

  it("ignores trailing blank lines at the end", () => {
    expect(computeContentHash(`${code}\n\n\n`)).toBe(computeContentHash(code));
  });

  it("keeps leading indentation", () => {
    expect(computeContentHash("def add(a, b):\n    return a + b")).not.toBe(
      computeContentHash(code),
    );
  });

  it("gives different hashes for different text", () => {
    expect(computeContentHash("a")).not.toBe(computeContentHash("b"));
  });
});
