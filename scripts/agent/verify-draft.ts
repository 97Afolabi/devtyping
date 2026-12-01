import { computeContentHash } from "../../src/lib/server/content-hash.ts";
import { runInSandbox } from "../verifier/sandbox.ts";
import { verifyExercise } from "../verifier/verify.ts";
import type { Draft } from "./pipeline.ts";

export function verifyDraft(draft: Draft, topicSlug: string) {
  return verifyExercise(
    {
      text: draft.text,
      expectedOutput: draft.expectedOutput,
      topicSlug,
      category: draft.category,
      contentHash: computeContentHash(draft.text),
    },
    (runner, code) => runInSandbox(runner, code),
  );
}
