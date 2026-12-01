import { parseAllDocuments } from "yaml";

export type ConfigCheck = { ok: true } | { ok: false; message: string };

// Parser check only. It does not validate against a schema.
export function checkConfig(
  format: "yaml" | "json",
  text: string,
): ConfigCheck {
  if (format === "json") {
    try {
      JSON.parse(text);
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        message: error instanceof Error ? error.message : "Invalid JSON",
      };
    }
  }

  const documents = parseAllDocuments(text);
  const firstError = documents.flatMap((doc) => doc.errors)[0];
  return firstError ? { ok: false, message: firstError.message } : { ok: true };
}
