import { ExercisePracticeLink, ExerciseSource } from "../interfaces/Exercise";

const SOURCE_KINDS = new Set(["original", "derived", "verbatim"]);
const SOURCE_LICENSES = new Set([
  "MIT",
  "CC-BY-SA-4.0",
  "Apache-2.0",
  "original",
]);

export function parseSource(value: unknown): ExerciseSource {
  if (typeof value !== "object" || value === null) {
    throw new Error("source is required");
  }

  const source = value as Record<string, unknown>;

  if (typeof source.kind !== "string" || !SOURCE_KINDS.has(source.kind)) {
    throw new Error("source.kind must be original, derived, or verbatim");
  }
  if (typeof source.origin !== "string" || !source.origin.trim()) {
    throw new Error("source.origin is required");
  }
  if (
    typeof source.license !== "string" ||
    !SOURCE_LICENSES.has(source.license)
  ) {
    throw new Error(
      "source.license must be MIT, CC-BY-SA-4.0, Apache-2.0, or original",
    );
  }
  if (
    source.license !== "original" &&
    (typeof source.attribution !== "string" || !source.attribution.trim())
  ) {
    throw new Error(
      "source.attribution is required when license isn't original",
    );
  }
  if (source.url !== undefined && typeof source.url !== "string") {
    throw new Error("source.url must be a string");
  }

  return {
    kind: source.kind as ExerciseSource["kind"],
    origin: source.origin.trim(),
    license: source.license as ExerciseSource["license"],
    ...(source.url ? { url: source.url as string } : {}),
    ...(source.attribution
      ? { attribution: source.attribution as string }
      : {}),
  };
}

const VALID_DIFFICULTIES = new Set([1, 2, 3]);

export function parseCategory(value: unknown): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "string" || !value.trim()) {
    throw new Error("category must be a non-empty string");
  }
  return value.trim();
}

export function parseDifficulty(value: unknown): 1 | 2 | 3 | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "number" || !VALID_DIFFICULTIES.has(value)) {
    throw new Error("difficulty must be 1, 2, or 3");
  }
  return value as 1 | 2 | 3;
}

export const MAX_EXPECTED_OUTPUT_LENGTH = 10_000;

export function parseExpectedOutput(value: unknown): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "string" || !value.trim()) {
    throw new Error("expectedOutput must be a non-empty string");
  }
  if (value.length > MAX_EXPECTED_OUTPUT_LENGTH) {
    throw new Error(
      `expectedOutput must be at most ${MAX_EXPECTED_OUTPUT_LENGTH} characters`,
    );
  }
  return value;
}

const PRACTICE_LINK_PROVIDERS = new Set([
  "leetcode",
  "hackerrank",
  "codewars",
  "other",
]);
const MAX_PRACTICE_LINKS = 10;

export function parsePracticeLinks(
  value: unknown,
): ExercisePracticeLink[] | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (!Array.isArray(value) || value.length > MAX_PRACTICE_LINKS) {
    throw new Error(
      `practiceLinks must be an array of at most ${MAX_PRACTICE_LINKS} items`,
    );
  }

  return value.map((item, index) => {
    if (
      typeof item !== "object" ||
      item === null ||
      typeof (item as Record<string, unknown>).label !== "string" ||
      !(item as Record<string, string>).label.trim() ||
      typeof (item as Record<string, unknown>).url !== "string" ||
      !(item as Record<string, string>).url.trim() ||
      typeof (item as Record<string, unknown>).provider !== "string" ||
      !PRACTICE_LINK_PROVIDERS.has((item as Record<string, string>).provider) ||
      typeof (item as Record<string, unknown>).free !== "boolean"
    ) {
      throw new Error(`practiceLinks[${index}] is invalid`);
    }

    return item as ExercisePracticeLink;
  });
}

export const MAX_TITLE_LENGTH = 150;
export const MAX_TEXT_LENGTH = 50_000;

export interface ValidatedSubmission {
  title: string;
  topicSlug: string;
  text: string;
  source: ExerciseSource;
  practiceLinks?: ExercisePracticeLink[];
  category?: string;
  difficulty?: 1 | 2 | 3;
  expectedOutput?: string;
}

function collectError(errors: string[], run: () => void): void {
  try {
    run();
  } catch (error) {
    errors.push(error instanceof Error ? error.message : "Invalid input");
  }
}

// Collects every error, so the caller can fix all of them in one pass.
export function validateSubmission(body: unknown): {
  errors: string[];
  value?: ValidatedSubmission;
} {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { errors: ["Request body must be a JSON object"] };
  }

  const input = body as Record<string, unknown>;
  const errors: string[] = [];

  const title = typeof input.title === "string" ? input.title.trim() : "";
  const topicSlug = typeof input.topic === "string" ? input.topic.trim() : "";
  const text = typeof input.text === "string" ? input.text : "";

  if (!title) errors.push("title is required");
  if (title.length > MAX_TITLE_LENGTH) {
    errors.push(`title must be at most ${MAX_TITLE_LENGTH} characters`);
  }
  if (!topicSlug) errors.push("topic is required");
  if (!text.trim()) errors.push("text is required");
  if (text.length > MAX_TEXT_LENGTH) {
    errors.push(`text must be at most ${MAX_TEXT_LENGTH} characters`);
  }

  let source: ExerciseSource | undefined;
  let practiceLinks: ExercisePracticeLink[] | undefined;
  let category: string | undefined;
  let difficulty: 1 | 2 | 3 | undefined;
  let expectedOutput: string | undefined;
  collectError(errors, () => (source = parseSource(input.source)));
  collectError(
    errors,
    () => (practiceLinks = parsePracticeLinks(input.practiceLinks)),
  );
  collectError(errors, () => (category = parseCategory(input.category)));
  collectError(errors, () => (difficulty = parseDifficulty(input.difficulty)));
  collectError(
    errors,
    () => (expectedOutput = parseExpectedOutput(input.expectedOutput)),
  );

  if (errors.length > 0 || !source) {
    return { errors };
  }

  return {
    errors,
    value: {
      title,
      topicSlug,
      text,
      source,
      practiceLinks,
      category,
      difficulty,
      expectedOutput,
    },
  };
}
