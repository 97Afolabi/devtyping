import {
  BackfillRequiredError,
  DuplicateContentError,
  ExerciseForbiddenError,
  ExerciseNotFoundError,
  updateExercise,
} from "../../src/lib/server/firestore-admin";
import { computeContentHash } from "../../src/lib/server/content-hash";
import { store } from "./helpers/fake-firestore";

jest.mock("firebase-admin/firestore", () => ({
  FieldValue: { increment: (n: number) => ({ __inc: n }) },
}));

jest.mock("../../src/lib/server/firebase-admin", () => {
  const { createFakeDb } = require("./helpers/fake-firestore");
  return { adminDb: createFakeDb() };
});

const admin = { username: "admin", isAgent: false };
const agent = { username: "agent-owner", isAgent: true };

const OLD_TEXT = "def add(a, b):\n  return a + b";
const NEW_TEXT = "def add(first, second):\n  return first + second";
const hashOf = (text: string) => computeContentHash(text);

function seedExercise(
  slug: string,
  {
    text = OLD_TEXT,
    author = "agent-owner",
    isActive = true,
    withHash = true,
    withRecord = true,
  } = {},
) {
  store.set(`exercises/${slug}`, {
    slug,
    title: "Add numbers",
    author,
    isActive,
    topicSlug: "python",
    upVotes: 3,
    downVotes: 1,
  });
  store.set(`exercise_details/${slug}`, {
    slug,
    text,
    ...(withHash ? { contentHash: hashOf(text) } : {}),
  });
  if (withHash && withRecord && !store.has(`content_hashes/${hashOf(text)}`)) {
    store.set(`content_hashes/${hashOf(text)}`, { slug });
  }
}

describe("updateExercise", () => {
  beforeEach(() => {
    store.clear();
    store.set("topics/python", { countActive: 1, countInactive: 0 });
  });

  it("returns not found for an unknown slug", async () => {
    await expect(
      updateExercise("nope", { title: "x" }, admin),
    ).rejects.toBeInstanceOf(ExerciseNotFoundError);
  });

  it("leaves hash records alone when the content is unchanged", async () => {
    seedExercise("a");
    const recordsBefore = JSON.stringify(
      [...store.entries()].filter(([k]) => k.startsWith("content_hashes/")),
    );

    await updateExercise("a", { text: `${OLD_TEXT}  \r\n` }, admin);

    const recordsAfter = JSON.stringify(
      [...store.entries()].filter(([k]) => k.startsWith("content_hashes/")),
    );
    expect(recordsAfter).toBe(recordsBefore);
  });

  it("moves the hash record when the content is new", async () => {
    seedExercise("a");

    await updateExercise("a", { text: NEW_TEXT }, admin);

    expect(store.has(`content_hashes/${hashOf(OLD_TEXT)}`)).toBe(false);
    expect(store.get(`content_hashes/${hashOf(NEW_TEXT)}`)).toEqual({
      slug: "a",
    });
    expect(store.get("exercise_details/a")).toMatchObject({
      text: NEW_TEXT,
      contentHash: hashOf(NEW_TEXT),
      lineCount: 2,
    });
  });

  it("rejects content that belongs to another exercise", async () => {
    seedExercise("a");
    seedExercise("b", { text: NEW_TEXT });

    await expect(
      updateExercise("a", { text: NEW_TEXT }, admin),
    ).rejects.toBeInstanceOf(DuplicateContentError);
    expect(store.get("exercise_details/a")?.text).toBe(OLD_TEXT);
  });

  it("points the old record to a legacy duplicate", async () => {
    seedExercise("a");
    seedExercise("legacy");

    await updateExercise("a", { text: NEW_TEXT }, admin);

    expect(store.get(`content_hashes/${hashOf(OLD_TEXT)}`)).toEqual({
      slug: "legacy",
    });
  });

  it("requires the backfill before a text change", async () => {
    seedExercise("a", { withHash: false });

    await expect(
      updateExercise("a", { text: NEW_TEXT }, admin),
    ).rejects.toBeInstanceOf(BackfillRequiredError);
  });

  it("keeps the slug and votes when the title changes", async () => {
    seedExercise("a");

    await updateExercise("a", { title: "Sum two numbers" }, admin);

    expect(store.get("exercises/a")).toMatchObject({
      slug: "a",
      title: "Sum two numbers",
      upVotes: 3,
      downVotes: 1,
      isActive: true,
    });
  });

  it("updates expectedOutput without touching hash records", async () => {
    seedExercise("a");

    await updateExercise("a", { expectedOutput: "3" }, admin);

    expect(store.get("exercise_details/a")).toMatchObject({
      expectedOutput: "3",
      contentHash: hashOf(OLD_TEXT),
    });
  });

  it("keeps the status for an admin update", async () => {
    seedExercise("a");

    await expect(
      updateExercise("a", { text: NEW_TEXT }, admin),
    ).resolves.toEqual({
      isActive: true,
    });
    expect(store.get("topics/python")).toEqual({
      countActive: 1,
      countInactive: 0,
    });
  });

  it("refuses an agent update of another author's sample", async () => {
    seedExercise("a", { author: "someone-else" });

    await expect(
      updateExercise("a", { text: NEW_TEXT }, agent),
    ).rejects.toBeInstanceOf(ExerciseForbiddenError);
  });

  it("returns a live sample to inactive after an agent text change", async () => {
    seedExercise("a");

    await expect(
      updateExercise("a", { text: NEW_TEXT }, agent),
    ).resolves.toEqual({
      isActive: false,
    });
    expect(store.get("exercises/a")?.isActive).toBe(false);
    expect(store.get("topics/python")).toMatchObject({
      countActive: 0,
      countInactive: 1,
    });
  });

  it("returns a live sample to inactive after an agent title change", async () => {
    seedExercise("a");

    await updateExercise("a", { title: "New title" }, agent);

    expect(store.get("exercises/a")?.isActive).toBe(false);
  });

  it("does not change counts for an agent update of an inactive sample", async () => {
    seedExercise("a", { isActive: false });

    await updateExercise("a", { text: NEW_TEXT }, agent);

    expect(store.get("topics/python")).toEqual({
      countActive: 1,
      countInactive: 0,
    });
  });
});
