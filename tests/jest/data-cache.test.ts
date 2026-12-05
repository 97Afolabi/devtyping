const mockIdb = {
  topicGet: jest.fn(),
  topicSet: jest.fn(),
  summaries: jest.fn(),
  replaceActive: jest.fn(),
  replaceInactive: jest.fn(),
  exerciseGet: jest.fn(),
  detailsGet: jest.fn(),
  exerciseSet: jest.fn(),
  detailsSet: jest.fn(),
  deleteIDB: jest.fn(),
};
const mockFirestore = {
  topicFind: jest.fn(),
  findAllActive: jest.fn(),
  exerciseFind: jest.fn(),
};

jest.mock("../../src/lib/data/indexeddb/indexeddb", () => ({
  IDBTopic: {
    get: (...a: unknown[]) => mockIdb.topicGet(...a),
    set: (...a: unknown[]) => mockIdb.topicSet(...a),
    getExerciseSummary: (...a: unknown[]) => mockIdb.summaries(...a),
    getInactiveExerciseSummary: (...a: unknown[]) => mockIdb.summaries(...a),
  },
  IDBExercise: {
    get: (...a: unknown[]) => mockIdb.exerciseGet(...a),
    set: (...a: unknown[]) => mockIdb.exerciseSet(...a),
    replaceForTopic: (...a: unknown[]) => mockIdb.replaceActive(...a),
  },
  IDBInactiveExercise: {
    get: (...a: unknown[]) => mockIdb.exerciseGet(...a),
    set: (...a: unknown[]) => mockIdb.exerciseSet(...a),
    replaceForTopic: (...a: unknown[]) => mockIdb.replaceInactive(...a),
  },
  IDBExerciseDetails: {
    get: (...a: unknown[]) => mockIdb.detailsGet(...a),
    set: (...a: unknown[]) => mockIdb.detailsSet(...a),
  },
  deleteIDB: (...a: unknown[]) => mockIdb.deleteIDB(...a),
}));
jest.mock("../../src/lib/data/firebase/firestore/topics", () => ({
  firestoreTopic: {
    findById: (...a: unknown[]) => mockFirestore.topicFind(...a),
  },
}));
jest.mock("../../src/lib/data/firebase/firestore/exercises", () => ({
  firestoreExercise: {
    findAllActive: (...a: unknown[]) => mockFirestore.findAllActive(...a),
    findAllInactive: jest.fn(),
    findById: (...a: unknown[]) => mockFirestore.exerciseFind(...a),
  },
}));

import { exercise, topic } from "../../src/lib/data/data";
import { CACHE_TTL_MS } from "../../src/lib/data/indexeddb/freshness";

const fresh = () => Date.now() - 1000;
const expired = () => Date.now() - CACHE_TTL_MS - 1000;
const sample = {
  slug: "a",
  topicSlug: "csharp",
  title: "A",
  author: "tester",
  downVotes: 0,
  upVotes: 0,
  isActive: true,
};

describe("topic cache", () => {
  beforeEach(() => {
    jest.spyOn(console, "error").mockImplementation(() => undefined);
  });

  it("serves a fresh cached topic without calling Firestore", async () => {
    mockIdb.topicGet.mockResolvedValue({ slug: "csharp", cachedAt: fresh() });
    mockIdb.summaries.mockResolvedValue([sample]);

    const result = await topic.getActiveExercises("csharp");

    expect(result.samples).toEqual([sample]);
    expect(mockFirestore.topicFind).not.toHaveBeenCalled();
  });

  it("refetches an expired topic and replaces its samples", async () => {
    mockIdb.topicGet.mockResolvedValue({ slug: "csharp", cachedAt: expired() });
    mockIdb.summaries.mockResolvedValue([sample]);
    mockFirestore.topicFind.mockResolvedValue({ slug: "csharp" });
    mockFirestore.findAllActive.mockResolvedValue([{ ...sample, slug: "b" }]);

    const result = await topic.getActiveExercises("csharp");

    expect(mockFirestore.topicFind).toHaveBeenCalledWith("csharp");
    expect(mockIdb.replaceActive).toHaveBeenCalledWith("csharp", [
      { ...sample, slug: "b" },
    ]);
    expect(result.samples).toEqual([{ ...sample, slug: "b" }]);
  });

  it("refetches a record that has no save time", async () => {
    mockIdb.topicGet.mockResolvedValue({ slug: "csharp" });
    mockIdb.summaries.mockResolvedValue([sample]);
    mockFirestore.topicFind.mockResolvedValue({ slug: "csharp" });
    mockFirestore.findAllActive.mockResolvedValue([sample]);

    await topic.getActiveExercises("csharp");

    expect(mockFirestore.topicFind).toHaveBeenCalled();
  });

  it("serves the expired copy when Firestore fails", async () => {
    mockIdb.topicGet.mockResolvedValue({ slug: "csharp", cachedAt: expired() });
    mockIdb.summaries.mockResolvedValue([sample]);
    mockFirestore.topicFind.mockRejectedValue(new Error("offline"));

    const result = await topic.getActiveExercises("csharp");

    expect(result.samples).toEqual([sample]);
    expect(mockIdb.deleteIDB).not.toHaveBeenCalled();
  });

  it("clears the cache and throws when nothing is cached and Firestore fails", async () => {
    mockIdb.topicGet.mockResolvedValue(undefined);
    mockFirestore.topicFind.mockRejectedValue(new Error("offline"));

    await expect(topic.getActiveExercises("csharp")).rejects.toThrow(
      "Unable to get topic",
    );
    expect(mockIdb.deleteIDB).toHaveBeenCalled();
  });

  it("replaces the samples of the topic when the server data warms the cache", async () => {
    await topic.warmCache(
      { slug: "csharp", title: "C#", description: "", samples: [sample] },
      "",
    );

    expect(mockIdb.replaceActive).toHaveBeenCalledWith("csharp", [sample]);
  });
});

describe("exercise cache", () => {
  beforeEach(() => {
    jest.spyOn(console, "error").mockImplementation(() => undefined);
  });

  const summary = { slug: "a", title: "A" };

  it("serves a fresh cached exercise without calling Firestore", async () => {
    mockIdb.exerciseGet.mockResolvedValue({ ...summary });
    mockIdb.detailsGet.mockResolvedValue({ text: "code", cachedAt: fresh() });

    const result = await exercise.getActive("a");

    expect(result.text).toBe("code");
    expect(mockFirestore.exerciseFind).not.toHaveBeenCalled();
  });

  it("refetches an expired exercise", async () => {
    mockIdb.exerciseGet.mockResolvedValue({ ...summary });
    mockIdb.detailsGet.mockResolvedValue({ text: "old", cachedAt: expired() });
    mockFirestore.exerciseFind.mockResolvedValue({
      summary,
      detail: { text: "new" },
    });

    const result = await exercise.getActive("a");

    expect(result.text).toBe("new");
    expect(mockIdb.detailsSet).toHaveBeenCalledWith({ text: "new" });
  });

  it("serves the expired copy when Firestore fails", async () => {
    mockIdb.exerciseGet.mockResolvedValue({ ...summary });
    mockIdb.detailsGet.mockResolvedValue({ text: "old", cachedAt: expired() });
    mockFirestore.exerciseFind.mockRejectedValue(new Error("offline"));

    const result = await exercise.getActive("a");

    expect(result.text).toBe("old");
    expect(mockIdb.deleteIDB).not.toHaveBeenCalled();
  });
});
