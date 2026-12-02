import { NextResponse } from "next/server";
import {
  requireAdminUser,
  requireSubmitter,
} from "../../../../lib/server/firebase-auth";
import {
  BackfillRequiredError,
  deleteExercise,
  DuplicateContentError,
  ExerciseForbiddenError,
  ExerciseNotFoundError,
  TopicNotFoundError,
  updateExercise,
  UpdateExerciseInput,
} from "../../../../lib/server/firestore-admin";
import { readGuardedBody } from "../../../../lib/server/api-guard";
import {
  parseCategory,
  parseDifficulty,
  parseExpectedOutput,
  parsePracticeLinks,
} from "../../../../lib/server/exercise-parsers";

type ExerciseRouteContext = {
  params: Promise<{ slug: string }>;
};

function parseUpdateBody(value: unknown): UpdateExerciseInput {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("Request body must be a JSON object");
  }
  const body = value as Record<string, unknown>;
  const input: UpdateExerciseInput = {};

  if (body.title !== undefined) {
    if (typeof body.title !== "string" || !body.title.trim()) {
      throw new Error("title must be a non-empty string");
    }
    input.title = body.title.trim();
  }
  if (body.text !== undefined) {
    if (typeof body.text !== "string" || !body.text.trim()) {
      throw new Error("text must be a non-empty string");
    }
    input.text = body.text;
  }
  input.practiceLinks = parsePracticeLinks(body.practiceLinks);
  input.category = parseCategory(body.category);
  input.difficulty = parseDifficulty(body.difficulty);
  input.expectedOutput = parseExpectedOutput(body.expectedOutput);
  if (body.topic !== undefined) {
    if (typeof body.topic !== "string" || !body.topic.trim()) {
      throw new Error("topic must be a non-empty string");
    }
    input.topicSlug = body.topic.trim();
  }

  const definedKeys = Object.keys(input).filter(
    (key) => input[key as keyof UpdateExerciseInput] !== undefined,
  );
  if (definedKeys.length === 0) {
    throw new Error("Provide at least one field to update");
  }

  // Drop undefined keys so they do not reach the transaction.
  return Object.fromEntries(
    definedKeys.map((key) => [key, input[key as keyof UpdateExerciseInput]]),
  ) as UpdateExerciseInput;
}

export async function PATCH(request: Request, context: ExerciseRouteContext) {
  try {
    const submitter = await requireSubmitter(request);
    if (!submitter.isAgent && !submitter.isAdmin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { slug } = await context.params;

    const guarded = await readGuardedBody(
      request,
      `submit:${submitter.username}`,
    );
    if ("response" in guarded) {
      return guarded.response;
    }

    let input: UpdateExerciseInput;
    try {
      input = parseUpdateBody(guarded.body);
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "Invalid input" },
        { status: 400 },
      );
    }

    if (input.topicSlug !== undefined && submitter.isAgent) {
      return NextResponse.json(
        { error: "Only a reviewer can change the topic" },
        { status: 403 },
      );
    }

    const { isActive } = await updateExercise(slug, input, submitter);

    return NextResponse.json({ ok: true, isActive });
  } catch (error) {
    if (error instanceof ExerciseNotFoundError) {
      return NextResponse.json(
        { error: "Exercise not found" },
        { status: 404 },
      );
    }
    if (error instanceof ExerciseForbiddenError) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (error instanceof TopicNotFoundError) {
      return NextResponse.json({ error: "Topic not found" }, { status: 400 });
    }
    if (error instanceof DuplicateContentError) {
      return NextResponse.json(
        { error: "An exercise with the same content already exists" },
        { status: 409 },
      );
    }
    if (error instanceof BackfillRequiredError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }

    const errorMessage =
      error instanceof Error ? error.message : "Unable to update exercise";
    if (
      errorMessage.includes("authorization") ||
      errorMessage.includes("authentication") ||
      errorMessage.includes("authenticated")
    ) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    return NextResponse.json(
      { error: "Unable to update exercise" },
      { status: 500 },
    );
  }
}

// Reviewer action. Deletes the sample, frees its hash and fixes the topic count.
export async function DELETE(request: Request, context: ExerciseRouteContext) {
  try {
    await requireAdminUser(request);

    const { slug } = await context.params;
    const { topicSlug } = await deleteExercise(slug);

    return NextResponse.json({ ok: true, topicSlug });
  } catch (error) {
    if (error instanceof ExerciseNotFoundError) {
      return NextResponse.json(
        { error: "Exercise not found" },
        { status: 404 },
      );
    }

    const errorMessage =
      error instanceof Error ? error.message : "Unable to delete exercise";

    if (errorMessage === "Forbidden") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (
      errorMessage.includes("authorization") ||
      errorMessage.includes("authentication") ||
      errorMessage.includes("authenticated")
    ) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    return NextResponse.json(
      { error: "Unable to delete exercise" },
      { status: 500 },
    );
  }
}
