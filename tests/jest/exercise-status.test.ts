const mockTransaction = {
  get: jest.fn(),
  update: jest.fn(),
};

jest.mock("firebase-admin/firestore", () => ({
  FieldValue: { increment: (n: number) => ({ increment: n }) },
}));
jest.mock("../../src/lib/server/firebase-admin", () => ({
  adminDb: {
    collection: (name: string) => ({
      doc: (id: string) => ({ collection: name, id }),
    }),
    runTransaction: (fn: (t: typeof mockTransaction) => Promise<unknown>) =>
      fn(mockTransaction),
  },
}));

import { setExerciseStatus } from "../../src/lib/server/firestore-admin";

function existing(data: Record<string, unknown> | undefined) {
  mockTransaction.get.mockResolvedValue({
    exists: data !== undefined,
    data: () => data,
  });
}

describe("setExerciseStatus", () => {
  it("activates an inactive sample and moves the topic counts", async () => {
    existing({ isActive: false, topicSlug: "aspnet" });

    const result = await setExerciseStatus("s1", true);

    expect(result).toEqual({
      isActive: true,
      topicSlug: "aspnet",
      changed: true,
    });
    expect(mockTransaction.update).toHaveBeenCalledTimes(2);
    expect(mockTransaction.update).toHaveBeenCalledWith(
      { collection: "exercises", id: "s1" },
      expect.objectContaining({ isActive: true }),
    );
    expect(mockTransaction.update).toHaveBeenCalledWith(
      { collection: "topics", id: "aspnet" },
      expect.objectContaining({
        countActive: { increment: 1 },
        countInactive: { increment: -1 },
      }),
    );
  });

  it("deactivates an active sample and moves the topic counts", async () => {
    existing({ isActive: true, topicSlug: "aspnet" });

    const result = await setExerciseStatus("s1", false);

    expect(result.changed).toBe(true);
    expect(mockTransaction.update).toHaveBeenCalledWith(
      { collection: "topics", id: "aspnet" },
      expect.objectContaining({
        countActive: { increment: -1 },
        countInactive: { increment: 1 },
      }),
    );
  });

  it("changes nothing when the sample already has the requested state", async () => {
    existing({ isActive: true, topicSlug: "aspnet" });

    const result = await setExerciseStatus("s1", true);

    expect(result).toEqual({
      isActive: true,
      topicSlug: "aspnet",
      changed: false,
    });
    expect(mockTransaction.update).not.toHaveBeenCalled();
  });

  it("throws when the sample does not exist", async () => {
    existing(undefined);

    await expect(setExerciseStatus("missing", true)).rejects.toThrow(
      "Exercise not found",
    );
  });

  it("throws when the stored state is invalid", async () => {
    existing({ topicSlug: "aspnet" });

    await expect(setExerciseStatus("s1", true)).rejects.toThrow(
      "Invalid exercise state",
    );
  });
});
