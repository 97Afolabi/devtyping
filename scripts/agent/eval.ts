// Usage: node scripts/agent/eval.ts
// Runs draft and sandbox test for each case, one attempt each. It does not submit.
// Env: ANTHROPIC_API_KEY, AGENT_MODEL (optional).
import { readFile } from "node:fs/promises";
import { createAnthropicModel } from "./model.ts";
import { draftAndTest } from "./pipeline.ts";
import { verifyDraft } from "./verify-draft.ts";

interface EvalCase {
  topic: string;
  idea: string;
}

const cases = JSON.parse(
  await readFile(new URL("./evals/cases.json", import.meta.url), "utf8"),
) as EvalCase[];
const model = createAnthropicModel();

let passed = 0;
for (const { topic, idea } of cases) {
  const { problems } = await draftAndTest({ topicSlug: topic, idea }, [], {
    model,
    verify: verifyDraft,
  });
  const ok = problems.length === 0;
  passed += ok ? 1 : 0;
  console.log(
    `${ok ? "PASS" : "FAIL"} ${topic}: ${idea}${ok ? "" : ` (${problems[0]})`}`,
  );
}

console.log(`First-attempt pass rate: ${passed} of ${cases.length}`);
