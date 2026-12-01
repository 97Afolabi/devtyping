import { NextResponse } from "next/server";
import { requireSubmitter } from "../../../lib/server/firebase-auth";
import {
  createExercise,
  DuplicateContentError,
} from "../../../lib/server/firestore-admin";
import {
  ExercisePracticeLink,
  ExerciseSource,
} from "../../../lib/interfaces/Exercise";
import {
  parseCategory,
  parseDifficulty,
  parsePracticeLinks,
  parseSource,
} from "../../../lib/server/exercise-parsers";

interface CreateExerciseRequestBody {
  title?: string;
  topic?: string;
  text?: string;
  practiceLinks?: unknown;
  category?: unknown;
  difficulty?: unknown;
  source?: unknown;
}

export async function POST(request: Request) {
  try {
    const user = await requireSubmitter(request);

    const body = (await request.json()) as CreateExerciseRequestBody;
    const title = body.title?.trim();
    const topic = body.topic?.trim();
    const text = body.text ?? "";

    if (!title || !topic || !text.trim()) {
      return NextResponse.json(
        { error: "Title, topic and text are required" },
        { status: 400 },
      );
    }

    let source: ExerciseSource;
    let practiceLinks: ExercisePracticeLink[] | undefined;
    let category: string | undefined;
    let difficulty: 1 | 2 | 3 | undefined;
    try {
      source = parseSource(body.source);
      practiceLinks = parsePracticeLinks(body.practiceLinks);
      category = parseCategory(body.category);
      difficulty = parseDifficulty(body.difficulty);
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "Invalid input" },
        { status: 400 },
      );
    }

    await createExercise({
      title,
      topicSlug: topic,
      text,
      author: user.username,
      source,
      practiceLinks,
      category,
      difficulty,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof DuplicateContentError) {
      return NextResponse.json(
        { error: "An exercise with the same content already exists" },
        { status: 409 },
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
