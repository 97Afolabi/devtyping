// Usage: node scripts/agent/cli.ts --topic javascript --idea "debounce a function"
//   [--base-url http://localhost:3000] [--allow-unverified]
// Env: AGENT_API_KEY (submit only), ANTHROPIC_API_KEY (model only), AGENT_MODEL (optional).
import { createApiClient, fetchTopicSlugs } from "./api.ts";
import { createAnthropicModel } from "./model.ts";
import { runAgent } from "./pipeline.ts";
import { verifyDraft } from "./verify-draft.ts";

function readOption(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? undefined : process.argv[index + 1];
}

const topicSlug = readOption("topic");
const idea = readOption("idea");
const baseUrl =
  readOption("base-url") ??
  process.env.AGENT_BASE_URL ??
  "http://localhost:3000";
const apiKey = process.env.AGENT_API_KEY;

if (!topicSlug || !idea) {
  throw new Error("Pass --topic and --idea");
}
if (!apiKey) {
  throw new Error("Set AGENT_API_KEY");
}

const topics = await fetchTopicSlugs(baseUrl);
if (!topics.includes(topicSlug)) {
  throw new Error(`Unknown topic "${topicSlug}". Topics: ${topics.join(", ")}`);
}

const outcome = await runAgent(
  { topicSlug, idea },
  {
    model: createAnthropicModel(),
    verify: verifyDraft,
    api: createApiClient(baseUrl, apiKey),
    requireVerified: !process.argv.includes("--allow-unverified"),
    log: (message) => console.log(message),
  },
);

console.log(JSON.stringify(outcome, null, 2));
process.exit(outcome.status === "submitted" ? 0 : 1);
