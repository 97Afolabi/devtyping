import { FieldValue } from "firebase-admin/firestore";
import {
  adjustSpaces,
  generateExerciseSlug,
  generateSlug,
} from "../constants/strings";
import { ExercisePracticeLink, ExerciseSource } from "../interfaces/Exercise";
import { computeContentHash } from "./content-hash";
import { adminDb } from "./firebase-admin";

export class DuplicateContentError extends Error {
  readonly existingSlug: string;

  constructor(existingSlug: string) {
    super("An exercise with the same content already exists");
    this.name = "DuplicateContentError";
    this.existingSlug = existingSlug;
  }
}

interface CreateTopicInput {
  title: string;
  summary: string;
  description: string;
}

interface CreateExerciseInput {
  title: string;
  topicSlug: string;
  text: string;
  author: string;
  source: ExerciseSource;
  practiceLinks?: ExercisePracticeLink[];
  category?: string;
  difficulty?: 1 | 2 | 3;
}

export class TopicExistsError extends Error {
  constructor() {
    super("A topic with this title already exists");
    this.name = "TopicExistsError";
  }
}

// Firestore code 6 is ALREADY_EXISTS.
const ALREADY_EXISTS_CODE = 6;

export async function createTopic(input: CreateTopicInput): Promise<void> {
  const slug = generateSlug(input.title);
  const now = new Date();

  try {
    // create() fails when the document exists. A set() would reset the counts.
    await adminDb.collection("topics").doc(slug).create({
      slug,
      title: input.title,
      summary: input.summary,
      description: input.description,
      countActive: 0,
      countInactive: 0,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
  } catch (error) {
    if ((error as { code?: number }).code === ALREADY_EXISTS_CODE) {
      throw new TopicExistsError();
    }
    throw error;
  }
}

export async function createExercise(
  input: CreateExerciseInput,
): Promise<void> {
  const slug = generateExerciseSlug(input.title);
  const now = new Date();

  await adminDb.runTransaction(async (transaction) => {
    const topicRef = adminDb.collection("topics").doc(input.topicSlug);
    const topicSnap = await transaction.get(topicRef);
    if (!topicSnap.exists) {
      throw new Error("Topic not found");
    }

    const summaryRef = adminDb.collection("exercises").doc(slug);
    const detailRef = adminDb.collection("exercise_details").doc(slug);
    const normalizedText = adjustSpaces(input.text);
    const lineCount = normalizedText.split("\n").length;
    const contentHash = computeContentHash(normalizedText);
    const hashRef = adminDb.collection("content_hashes").doc(contentHash);

    // All reads must happen before any write in a transaction.
    const hashSnap = await transaction.get(hashRef);
    if (hashSnap.exists) {
      throw new DuplicateContentError(hashSnap.get("slug"));
    }

    transaction.create(hashRef, { slug });

    transaction.set(
      summaryRef,
      {
        slug,
        title: input.title,
        topicSlug: input.topicSlug,
        author: input.author,
        source: input.source,
        downVotes: 0,
        upVotes: 0,
        isActive: false,
        createdAt: now,
        updatedAt: now,
      },
      { merge: true },
    );

    transaction.set(
      detailRef,
      {
        slug,
        text: normalizedText,
        contentHash,
        lineCount,
        ...(input.practiceLinks?.length
          ? { practiceLinks: input.practiceLinks }
          : {}),
        ...(input.category ? { category: input.category } : {}),
        ...(input.difficulty ? { difficulty: input.difficulty } : {}),
      },
      { merge: true },
    );

    transaction.update(topicRef, {
      countInactive: FieldValue.increment(1),
      updatedAt: now,
    });
  });
}

export async function toggleExerciseStatus(slug: string): Promise<{
  isActive: boolean;
  topicSlug: string;
}> {
  return await adminDb.runTransaction(async (transaction) => {
    const exerciseRef = adminDb.collection("exercises").doc(slug);
    const exerciseSnap = await transaction.get(exerciseRef);

    if (!exerciseSnap.exists) {
      throw new Error("Exercise not found");
    }

    const exerciseData = exerciseSnap.data() as {
      isActive?: boolean;
      topicSlug?: string;
    };

    if (typeof exerciseData.isActive !== "boolean" || !exerciseData.topicSlug) {
      throw new Error("Invalid exercise state");
    }

    const nextActiveState = !exerciseData.isActive;
    const topicRef = adminDb.collection("topics").doc(exerciseData.topicSlug);

    transaction.update(exerciseRef, {
      isActive: nextActiveState,
      updatedAt: new Date(),
    });

    transaction.update(topicRef, {
      countActive: FieldValue.increment(nextActiveState ? 1 : -1),
      countInactive: FieldValue.increment(nextActiveState ? -1 : 1),
      updatedAt: new Date(),
    });

    return {
      isActive: nextActiveState,
      topicSlug: exerciseData.topicSlug,
    };
  });
}
