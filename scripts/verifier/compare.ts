export function normalizeOutput(text: string): string {
  return text
    .replaceAll("\r\n", "\n")
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .trimEnd();
}

export type Comparison =
  { ok: true } | { ok: false; line: number; expected: string; actual: string };

export function compareOutput(expected: string, actual: string): Comparison {
  const expectedLines = normalizeOutput(expected).split("\n");
  const actualLines = normalizeOutput(actual).split("\n");
  const longest = Math.max(expectedLines.length, actualLines.length);

  for (let index = 0; index < longest; index += 1) {
    if (expectedLines[index] !== actualLines[index]) {
      return {
        ok: false,
        line: index + 1,
        expected: expectedLines[index] ?? "(no line)",
        actual: actualLines[index] ?? "(no line)",
      };
    }
  }
  return { ok: true };
}
