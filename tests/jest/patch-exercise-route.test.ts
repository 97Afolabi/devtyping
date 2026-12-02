import { DELETE, PATCH } from "../../src/app/api/exercises/[slug]/route";
import { resetRateLimits } from "../../src/lib/server/request-limits";
import {
  requireAdminUser,
  requireSubmitter,
} from "../../src/lib/server/firebase-auth";
import {
  deleteExercise,
  DuplicateContentError,
  ExerciseNotFoundError,
  updateExercise,
} from "../../src/lib/server/firestore-admin";

jest.mock("../../src/lib/server/firebase-auth", () => ({
  requireSubmitter: jest.fn(),
  requireAdminUser: jest.fn(),
}));
jest.mock("../../src/lib/server/firestore-admin", () => {
  const actual = jest.requireActual("../../src/lib/server/firestore-admin");
  return { ...actual, updateExercise: jest.fn(), deleteExercise: jest.fn() };
});
jest.mock("../../src/lib/server/firebase-admin", () => ({ adminDb: {} }));

const context = { params: Promise.resolve({ slug: "sample" }) };

function patch(body: unknown) {
  return PATCH(
    new Request("http://localhost/api/exercises/sample", {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
    context,
  );
}

describe("PATCH /api/exercises/[slug]", () => {
  beforeEach(() => {
    resetRateLimits();
    (requireSubmitter as jest.Mock).mockResolvedValue({
      username: "admin",
      isAdmin: true,
      isAgent: false,
    });
  });

  it("refuses a signed-in user who is not an admin", async () => {
    (requireSubmitter as jest.Mock).mockResolvedValue({
      username: "alice",
      isAdmin: false,
      isAgent: false,
    });

    expect((await patch({ title: "New" })).status).toBe(403);
    expect(updateExercise).not.toHaveBeenCalled();
  });

  it("returns 401 when authentication fails", async () => {
    (requireSubmitter as jest.Mock).mockRejectedValue(
      new Error("Invalid authentication token"),
    );

    expect((await patch({ title: "New" })).status).toBe(401);
  });

  it("returns 400 when the body is not an object", async () => {
    expect((await patch(null)).status).toBe(400);
  });

  it("refuses a topic change from the agent", async () => {
    (requireSubmitter as jest.Mock).mockResolvedValue({
      username: "agent-owner",
      isAdmin: false,
      isAgent: true,
    });

    expect((await patch({ topic: "go" })).status).toBe(403);
    expect(updateExercise).not.toHaveBeenCalled();
  });

  it("returns 400 for an empty update", async () => {
    expect((await patch({})).status).toBe(400);
  });

  it("returns 400 for invalid fields", async () => {
    expect((await patch({ difficulty: 7 })).status).toBe(400);
    expect((await patch({ text: "   " })).status).toBe(400);
  });

  it("returns 409 for duplicate content", async () => {
    (updateExercise as jest.Mock).mockRejectedValue(
      new DuplicateContentError("other"),
    );

    expect((await patch({ text: "x = 1" })).status).toBe(409);
  });

  it("passes only the provided fields to the update", async () => {
    (updateExercise as jest.Mock).mockResolvedValue({ isActive: true });

    const response = await patch({ title: "New title" });

    expect(response.status).toBe(200);
    expect(updateExercise).toHaveBeenCalledWith(
      "sample",
      { title: "New title" },
      expect.objectContaining({ username: "admin" }),
    );
  });
});

describe("DELETE /api/exercises/[slug]", () => {
  const remove = () =>
    DELETE(
      new Request("http://localhost/api/exercises/sample", {
        method: "DELETE",
      }),
      context,
    );

  it("deletes the exercise for an admin", async () => {
    (requireAdminUser as jest.Mock).mockResolvedValue({ isAdmin: true });
    (deleteExercise as jest.Mock).mockResolvedValue({ topicSlug: "python" });

    const response = await remove();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, topicSlug: "python" });
  });

  it("refuses a user who is not an admin", async () => {
    (requireAdminUser as jest.Mock).mockRejectedValue(new Error("Forbidden"));

    expect((await remove()).status).toBe(403);
    expect(deleteExercise).not.toHaveBeenCalled();
  });

  it("refuses the agent key", async () => {
    (requireAdminUser as jest.Mock).mockRejectedValue(
      new Error("Invalid authentication token"),
    );

    expect((await remove()).status).toBe(401);
  });

  it("returns 404 for an unknown exercise", async () => {
    (requireAdminUser as jest.Mock).mockResolvedValue({ isAdmin: true });
    (deleteExercise as jest.Mock).mockRejectedValue(
      new ExerciseNotFoundError(),
    );

    expect((await remove()).status).toBe(404);
  });
});
