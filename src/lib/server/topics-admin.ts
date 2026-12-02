import { adminDb } from "./firebase-admin";

export class UnknownTopicError extends Error {
  constructor() {
    super("Topic not found");
    this.name = "UnknownTopicError";
  }
}

export interface UpdateTopicInput {
  title?: string;
  summary?: string;
  description?: string;
}

// Firestore code 5 is NOT_FOUND.
const NOT_FOUND_CODE = 5;

// The slug, the counts and the status stay as they are. The slug is the
// document ID, and sample links depend on it.
export async function updateTopic(
  slug: string,
  input: UpdateTopicInput,
): Promise<void> {
  const fields: Record<string, unknown> = {};
  if (input.title !== undefined) fields.title = input.title;
  if (input.summary !== undefined) fields.summary = input.summary;
  if (input.description !== undefined) fields.description = input.description;

  try {
    // update() fails when the document does not exist, so it cannot create a topic.
    await adminDb
      .collection("topics")
      .doc(slug)
      .update({ ...fields, updatedAt: new Date() });
  } catch (error) {
    if ((error as { code?: number }).code === NOT_FOUND_CODE) {
      throw new UnknownTopicError();
    }
    throw error;
  }
}
