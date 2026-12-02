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

export class TopicNotFoundError extends Error {
  constructor() {
    super("Topic not found");
    this.name = "TopicNotFoundError";
  }
}

export class ExerciseNotFoundError extends Error {
  constructor() {
    super("Exercise not found");
    this.name = "ExerciseNotFoundError";
  }
}

export class ExerciseForbiddenError extends Error {
  constructor() {
    super("Forbidden");
    this.name = "ExerciseForbiddenError";
  }
}

export class BackfillRequiredError extends Error {
  constructor() {
    super("Content hash is missing. Run the backfill first.");
    this.name = "BackfillRequiredError";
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
  expectedOutput?: string;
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
): Promise<string> {
  const slug = generateExerciseSlug(input.title);
  const now = new Date();

  await adminDb.runTransaction(async (transaction) => {
    const topicRef = adminDb.collection("topics").doc(input.topicSlug);
    const topicSnap = await transaction.get(topicRef);
    if (!topicSnap.exists) {
      throw new TopicNotFoundError();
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
        ...(input.expectedOutput
          ? { expectedOutput: input.expectedOutput }
          : {}),
      },
      { merge: true },
    );

    transaction.update(topicRef, {
      countInactive: FieldValue.increment(1),
      updatedAt: now,
    });
  });

  return slug;
}

// Read-only pre-check for the validate route. createExercise stays the
// authority, because another submission can arrive after this check.
export async function findSubmissionConflicts(
  topicSlug: string,
  text: string,
): Promise<string[]> {
  const conflicts: string[] = [];

  const hash = computeContentHash(adjustSpaces(text));
  const [topicSnap, hashSnap] = await Promise.all([
    adminDb.collection("topics").doc(topicSlug).get(),
    adminDb.collection("content_hashes").doc(hash).get(),
  ]);

  if (!topicSnap.exists) {
    conflicts.push("Topic not found");
  }
  if (hashSnap.exists) {
    conflicts.push(
      `An exercise with the same content already exists (${hashSnap.get("slug")})`,
    );
  }

  return conflicts;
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

export interface UpdateExerciseInput {
  title?: string;
  text?: string;
  practiceLinks?: ExercisePracticeLink[];
  category?: string;
  difficulty?: 1 | 2 | 3;
  expectedOutput?: string;
  // Only a reviewer can move an exercise to another topic.
  topicSlug?: string;
}

export interface UpdateActor {
  username: string;
  isAgent: boolean;
}

export async function updateExercise(
  slug: string,
  input: UpdateExerciseInput,
  actor: UpdateActor,
): Promise<{ isActive: boolean }> {
  return await adminDb.runTransaction(async (transaction) => {
    const exerciseRef = adminDb.collection("exercises").doc(slug);
    const detailRef = adminDb.collection("exercise_details").doc(slug);

    // All reads must happen before any write in a transaction.
    const [exerciseSnap, detailSnap] = await Promise.all([
      transaction.get(exerciseRef),
      transaction.get(detailRef),
    ]);
    if (!exerciseSnap.exists || !detailSnap.exists) {
      throw new ExerciseNotFoundError();
    }

    const exercise = exerciseSnap.data() as {
      author: string;
      isActive: boolean;
      topicSlug: string;
    };
    if (actor.isAgent && exercise.author !== actor.username) {
      throw new ExerciseForbiddenError();
    }

    const movesTopic =
      input.topicSlug !== undefined && input.topicSlug !== exercise.topicSlug;
    const newTopicRef = input.topicSlug
      ? adminDb.collection("topics").doc(input.topicSlug)
      : undefined;
    if (movesTopic && newTopicRef) {
      const newTopicSnap = await transaction.get(newTopicRef);
      if (!newTopicSnap.exists) {
        throw new TopicNotFoundError();
      }
    }

    const detailUpdate: Record<string, unknown> = {};
    const hashRecordsToWrite: (() => void)[] = [];

    if (input.text !== undefined) {
      const oldHash = detailSnap.get("contentHash") as string | undefined;
      if (!oldHash) {
        throw new BackfillRequiredError();
      }

      const normalizedText = adjustSpaces(input.text);
      const newHash = computeContentHash(normalizedText);
      detailUpdate.text = normalizedText;
      detailUpdate.lineCount = normalizedText.split("\n").length;

      if (newHash !== oldHash) {
        const newHashRef = adminDb.collection("content_hashes").doc(newHash);
        const oldHashRef = adminDb.collection("content_hashes").doc(oldHash);
        const [newHashSnap, oldHashSnap, legacySnap] = await Promise.all([
          transaction.get(newHashRef),
          transaction.get(oldHashRef),
          transaction.get(
            adminDb
              .collection("exercise_details")
              .where("contentHash", "==", oldHash)
              .limit(2),
          ),
        ]);

        if (newHashSnap.exists && newHashSnap.get("slug") !== slug) {
          throw new DuplicateContentError(newHashSnap.get("slug"));
        }

        const legacySlug = legacySnap.docs
          .map((doc) => doc.id)
          .find((id) => id !== slug);

        detailUpdate.contentHash = newHash;
        hashRecordsToWrite.push(() => transaction.set(newHashRef, { slug }));
        // Change the old record only when it belongs to this exercise.
        if (oldHashSnap.exists && oldHashSnap.get("slug") === slug) {
          hashRecordsToWrite.push(() =>
            legacySlug
              ? transaction.set(oldHashRef, { slug: legacySlug })
              : transaction.delete(oldHashRef),
          );
        }
      }
    }

    if (input.practiceLinks !== undefined) {
      detailUpdate.practiceLinks = input.practiceLinks;
    }
    if (input.category !== undefined) {
      detailUpdate.category = input.category;
    }
    if (input.difficulty !== undefined) {
      detailUpdate.difficulty = input.difficulty;
    }
    if (input.expectedOutput !== undefined) {
      detailUpdate.expectedOutput = input.expectedOutput;
    }

    const now = new Date();
    // An agent change to a live sample returns it to inactive until approved.
    const deactivate = actor.isAgent && exercise.isActive;
    const exerciseUpdate: Record<string, unknown> = { updatedAt: now };
    if (input.title !== undefined) {
      exerciseUpdate.title = input.title;
    }
    if (deactivate) {
      exerciseUpdate.isActive = false;
    }
    if (movesTopic) {
      exerciseUpdate.topicSlug = input.topicSlug;
    }

    hashRecordsToWrite.forEach((write) => write());
    if (Object.keys(detailUpdate).length > 0) {
      transaction.update(detailRef, detailUpdate);
    }
    transaction.update(exerciseRef, exerciseUpdate);
    if (deactivate) {
      transaction.update(adminDb.collection("topics").doc(exercise.topicSlug), {
        countActive: FieldValue.increment(-1),
        countInactive: FieldValue.increment(1),
        updatedAt: now,
      });
    }

    if (movesTopic && newTopicRef) {
      const countField = exercise.isActive ? "countActive" : "countInactive";
      transaction.update(adminDb.collection("topics").doc(exercise.topicSlug), {
        [countField]: FieldValue.increment(-1),
        updatedAt: now,
      });
      transaction.update(newTopicRef, {
        [countField]: FieldValue.increment(1),
        updatedAt: now,
      });
    }

    return { isActive: deactivate ? false : exercise.isActive };
  });
}

export async function deleteExercise(
  slug: string,
): Promise<{ topicSlug: string }> {
  return await adminDb.runTransaction(async (transaction) => {
    const exerciseRef = adminDb.collection("exercises").doc(slug);
    const detailRef = adminDb.collection("exercise_details").doc(slug);

    // All reads must happen before any write in a transaction.
    const [exerciseSnap, detailSnap] = await Promise.all([
      transaction.get(exerciseRef),
      transaction.get(detailRef),
    ]);
    if (!exerciseSnap.exists) {
      throw new ExerciseNotFoundError();
    }

    const exercise = exerciseSnap.data() as {
      isActive: boolean;
      topicSlug: string;
    };
    const hash = detailSnap.get("contentHash") as string | undefined;

    let hashWrite: (() => void) | undefined;
    if (hash) {
      const hashRef = adminDb.collection("content_hashes").doc(hash);
      const [hashSnap, legacySnap] = await Promise.all([
        transaction.get(hashRef),
        transaction.get(
          adminDb
            .collection("exercise_details")
            .where("contentHash", "==", hash)
            .limit(2),
        ),
      ]);
      if (hashSnap.exists && hashSnap.get("slug") === slug) {
        const legacySlug = legacySnap.docs
          .map((doc) => doc.id)
          .find((id) => id !== slug);
        // A legacy duplicate with the same content takes over the record.
        hashWrite = () =>
          legacySlug
            ? transaction.set(hashRef, { slug: legacySlug })
            : transaction.delete(hashRef);
      }
    }

    hashWrite?.();
    transaction.delete(exerciseRef);
    transaction.delete(detailRef);
    transaction.update(adminDb.collection("topics").doc(exercise.topicSlug), {
      [exercise.isActive ? "countActive" : "countInactive"]:
        FieldValue.increment(-1),
      updatedAt: new Date(),
    });

    return { topicSlug: exercise.topicSlug };
  });
}
