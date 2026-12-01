import type { AgentApi, SubmissionBody } from "./api.ts";
import type { Model } from "./model.ts";
import { DRAFT_SYSTEM, REVIEW_SYSTEM, draftPrompt } from "./prompts.ts";
import type { VerificationResult } from "../verifier/verify.ts";

export const MIN_LINES = 30;

export interface Draft {
  title: string;
  text: string;
  expectedOutput?: string;
  category?: string;
  difficulty?: 1 | 2 | 3;
}

export interface Task {
  topicSlug: string;
  idea: string;
}

export interface AgentDeps {
  model: Model;
  // Runs the draft in the sandbox. It has no access to the API key.
  verify: (draft: Draft, topicSlug: string) => Promise<VerificationResult>;
  api: AgentApi;
  requireVerified?: boolean;
  log?: (message: string) => void;
}

export type AgentOutcome =
  | { status: "submitted"; slug: string; attempts: number }
  | { status: "duplicate"; attempts: number; reason: string }
  | { status: "failed"; attempts: number; reasons: string[] };

function extractJson(raw: string): unknown {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced ? fenced[1] : raw.slice(raw.indexOf("{"));
  return JSON.parse(candidate.slice(0, candidate.lastIndexOf("}") + 1));
}

export function parseDraft(raw: string): Draft {
  let value: Record<string, unknown>;
  try {
    value = extractJson(raw) as Record<string, unknown>;
  } catch {
    throw new Error("The reply was not valid JSON");
  }
  if (typeof value.title !== "string" || !value.title.trim()) {
    throw new Error("The draft has no title");
  }
  if (typeof value.text !== "string" || !value.text.trim()) {
    throw new Error("The draft has no text");
  }
  return {
    title: value.title.trim(),
    text: value.text,
    expectedOutput:
      typeof value.expectedOutput === "string"
        ? value.expectedOutput
        : undefined,
    category: typeof value.category === "string" ? value.category : undefined,
    difficulty: [1, 2, 3].includes(value.difficulty as number)
      ? (value.difficulty as 1 | 2 | 3)
      : undefined,
  };
}

// Steps 1 to 3 of an attempt: draft, check the shape, run the sandbox test.
// The evaluation script uses this part alone.
export async function draftAndTest(
  task: Task,
  feedback: string[],
  deps: Pick<AgentDeps, "model" | "verify" | "requireVerified">,
): Promise<{ draft?: Draft; problems: string[] }> {
  let draft: Draft;
  try {
    draft = parseDraft(
      await deps.model.complete({
        system: DRAFT_SYSTEM,
        user: draftPrompt(task.topicSlug, task.idea, feedback),
      }),
    );
  } catch (error) {
    return {
      problems: [error instanceof Error ? error.message : "Draft failed"],
    };
  }

  const lineCount = draft.text.split("\n").length;
  if (lineCount < MIN_LINES) {
    return {
      draft,
      problems: [`The text has ${lineCount} lines. Use at least ${MIN_LINES}.`],
    };
  }

  const result = await deps.verify(draft, task.topicSlug);
  const unverified =
    result.status === "skipped" && deps.requireVerified !== false;
  if (result.status === "fail" || unverified) {
    return { draft, problems: [`Test ${result.status}. ${result.message}`] };
  }
  return { draft, problems: [] };
}

async function reviewDraft(draft: Draft, deps: AgentDeps): Promise<string[]> {
  try {
    const raw = await deps.model.complete({
      system: REVIEW_SYSTEM,
      user: JSON.stringify(draft),
    });
    const review = extractJson(raw) as {
      approved?: boolean;
      issues?: string[];
    };
    return review.approved
      ? []
      : (review.issues ?? ["The review rejected the draft"]);
  } catch {
    return ["The review reply was not valid JSON"];
  }
}

export async function runAgent(
  task: Task,
  deps: AgentDeps,
  maxAttempts = 3,
): Promise<AgentOutcome> {
  const log = deps.log ?? (() => undefined);
  let feedback: string[] = [];

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    log(`Attempt ${attempt} of ${maxAttempts}`);

    const { draft, problems } = await draftAndTest(task, feedback, deps);
    if (!draft || problems.length > 0) {
      feedback = problems;
      log(`Draft problems: ${problems.join(" ")}`);
      continue;
    }

    const issues = await reviewDraft(draft, deps);
    if (issues.length > 0) {
      feedback = issues;
      log(`Review issues: ${issues.join(" ")}`);
      continue;
    }

    const body: SubmissionBody = {
      title: draft.title,
      topic: task.topicSlug,
      text: draft.text,
      source: { kind: "original", origin: "self", license: "original" },
      category: draft.category,
      difficulty: draft.difficulty,
      expectedOutput: draft.expectedOutput,
    };

    const validation = await deps.api.validate(body);
    if (!validation.valid) {
      const duplicate = validation.errors.find((error) =>
        error.includes("already exists"),
      );
      if (duplicate) {
        return { status: "duplicate", attempts: attempt, reason: duplicate };
      }
      feedback = validation.errors;
      log(`Validation errors: ${feedback.join(" ")}`);
      continue;
    }

    const submitted = await deps.api.submit(body);
    if (submitted.ok) {
      return { status: "submitted", slug: submitted.slug, attempts: attempt };
    }
    if (submitted.status === 409) {
      return {
        status: "duplicate",
        attempts: attempt,
        reason: submitted.error,
      };
    }
    if (submitted.status === 400) {
      feedback = [submitted.error];
      continue;
    }
    return {
      status: "failed",
      attempts: attempt,
      reasons: [
        `Submit failed with status ${submitted.status}. ${submitted.error}`,
      ],
    };
  }

  return { status: "failed", attempts: maxAttempts, reasons: feedback };
}
