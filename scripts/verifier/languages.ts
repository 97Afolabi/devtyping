export type Runner =
  | { kind: "node"; extension: "js" | "ts" }
  | { kind: "config"; format: "yaml" | "json" };

const RUNNERS_BY_NAME: Record<string, Runner> = {
  javascript: { kind: "node", extension: "js" },
  typescript: { kind: "node", extension: "ts" },
  yaml: { kind: "config", format: "yaml" },
  kubernetes: { kind: "config", format: "yaml" },
  "docker-compose": { kind: "config", format: "yaml" },
  json: { kind: "config", format: "json" },
};

// Match the topic slug first, then the category. Return null when no runner exists.
export function detectRunner(
  topicSlug: string,
  category?: string,
): Runner | null {
  for (const name of [topicSlug, category]) {
    const runner = name
      ? RUNNERS_BY_NAME[name.trim().toLowerCase()]
      : undefined;
    if (runner) {
      return runner;
    }
  }
  return null;
}
