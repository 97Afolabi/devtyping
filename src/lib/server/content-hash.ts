import { createHash } from "node:crypto";

export function normalizeForHash(text: string): string {
  return text
    .replaceAll("\r\n", "\n")
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .trimEnd();
}

export function computeContentHash(text: string): string {
  return createHash("sha256").update(normalizeForHash(text)).digest("hex");
}
