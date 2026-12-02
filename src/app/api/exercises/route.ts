import { NextResponse } from "next/server";
import { requireSubmitter } from "../../../lib/server/firebase-auth";
import {
  createExercise,
  DuplicateContentError,
  TopicNotFoundError,
} from "../../../lib/server/firestore-admin";
import { readGuardedBody } from "../../../lib/server/api-guard";
import { validateSubmission } from "../../../lib/server/exercise-parsers";

export async function POST(request: Request) {
  try {
    const user = await requireSubmitter(request);

    const guarded = await readGuardedBody(request, `submit:${user.username}`);
    if ("response" in guarded) {
      return guarded.response;
    }
    const body = guarded.body;

    const { errors, value } = validateSubmission(body);
    if (!value) {
      return NextResponse.json({ error: errors[0], errors }, { status: 400 });
    }

    const slug = await createExercise({
      title: value.title,
      topicSlug: value.topicSlug,
      text: value.text,
      author: user.username,
      source: value.source,
      practiceLinks: value.practiceLinks,
      category: value.category,
      difficulty: value.difficulty,
      expectedOutput: value.expectedOutput,
    });

    return NextResponse.json({ ok: true, slug });
  } catch (error) {
    if (error instanceof DuplicateContentError) {
      return NextResponse.json(
        {
          error: "An exercise with the same content already exists",
          existingSlug: error.existingSlug,
        },
        { status: 409 },
      );
    }
    if (error instanceof TopicNotFoundError) {
      return NextResponse.json(
        { error: "Topic not found", errors: ["Topic not found"] },
        { status: 400 },
      );
    }

    const errorMessage =
      error instanceof Error ? error.message : "Unable to save exercise";

    if (
      errorMessage.includes("authorization") ||
      errorMessage.includes("authentication") ||
      errorMessage.includes("authenticated")
    ) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    return NextResponse.json(
      { error: "Unable to save exercise" },
      { status: 500 },
    );
  }
}
