import { NextResponse } from "next/server";
import { requireSubmitter } from "../../../../lib/server/firebase-auth";
import {
  BackfillRequiredError,
  DuplicateContentError,
  ExerciseForbiddenError,
  ExerciseNotFoundError,
  updateExercise,
  UpdateExerciseInput,
} from "../../../../lib/server/firestore-admin";
import {
  parseCategory,
  parseDifficulty,
  parseExpectedOutput,
  parsePracticeLinks,
} from "../../../../lib/server/exercise-parsers";

type ExerciseRouteContext = {
  params: Promise<{ slug: string }>;
};

function parseUpdateBody(body: Record<string, unknown>): UpdateExerciseInput {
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

    let input: UpdateExerciseInput;
    try {
      const body = (await request.json()) as Record<string, unknown>;
      input = parseUpdateBody(body);
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "Invalid input" },
        { status: 400 },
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
