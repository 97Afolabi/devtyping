import { POST as createRoute } from "../../src/app/api/exercises/route";
import { POST as validateRoute } from "../../src/app/api/exercises/validate/route";
import { resetRateLimits } from "../../src/lib/server/request-limits";
import { requireSubmitter } from "../../src/lib/server/firebase-auth";
import {
  createExercise,
  DuplicateContentError,
  findSubmissionConflicts,
  TopicNotFoundError,
} from "../../src/lib/server/firestore-admin";

jest.mock("../../src/lib/server/firebase-auth", () => ({
  requireSubmitter: jest.fn(),
}));
jest.mock("../../src/lib/server/firestore-admin", () => {
  const actual = jest.requireActual("../../src/lib/server/firestore-admin");
  return {
    ...actual,
    createExercise: jest.fn(),
    findSubmissionConflicts: jest.fn(),
  };
});
jest.mock("../../src/lib/server/firebase-admin", () => ({ adminDb: {} }));

const validBody = {
  title: "Add numbers",
  topic: "python",
  text: "def add(a, b):\n  return a + b",
  source: { kind: "original", origin: "self", license: "original" },
};

const post = (route: (request: Request) => Promise<Response>, body: unknown) =>
  route(
    new Request("http://localhost/api/exercises", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

beforeEach(() => {
  resetRateLimits();
  (requireSubmitter as jest.Mock).mockResolvedValue({
    username: "alice",
    isAdmin: false,
    isAgent: false,
  });
});

describe("POST /api/exercises", () => {
  it("returns the slug on creation", async () => {
    (createExercise as jest.Mock).mockResolvedValue("add-numbers-1234567890");

    const response = await post(createRoute, validBody);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: true,
      slug: "add-numbers-1234567890",
    });
  });

  it("returns all validation errors with status 400", async () => {
    const response = await post(createRoute, { title: "x" });
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.errors.length).toBeGreaterThan(1);
    expect(json.error).toBe(json.errors[0]);
  });

  it("returns 400 for invalid JSON", async () => {
    expect((await post(createRoute, "{not json")).status).toBe(400);
  });

  it("returns 409 with the existing slug for a duplicate", async () => {
    (createExercise as jest.Mock).mockRejectedValue(
      new DuplicateContentError("existing-slug"),
    );

    const response = await post(createRoute, validBody);

    expect(response.status).toBe(409);
    expect((await response.json()).existingSlug).toBe("existing-slug");
  });

  it("returns 400 when the topic does not exist", async () => {
    (createExercise as jest.Mock).mockRejectedValue(new TopicNotFoundError());

    expect((await post(createRoute, validBody)).status).toBe(400);
  });

  it("returns 413 for a body over the size limit", async () => {
    const response = await post(createRoute, {
      ...validBody,
      text: "x".repeat(150_000),
    });

    expect(response.status).toBe(413);
  });

  it("returns 429 after too many submissions", async () => {
    (createExercise as jest.Mock).mockResolvedValue("slug");
    for (let i = 0; i < 20; i += 1) {
      expect((await post(createRoute, validBody)).status).toBe(200);
    }

    const response = await post(createRoute, validBody);

    expect(response.status).toBe(429);
    expect(Number(response.headers.get("retry-after"))).toBeGreaterThan(0);
  });

  it("returns 401 when authentication fails", async () => {
    (requireSubmitter as jest.Mock).mockRejectedValue(
      new Error("Invalid authentication token"),
    );

    expect((await post(createRoute, validBody)).status).toBe(401);
  });
});

describe("POST /api/exercises/validate", () => {
  it("returns valid when there are no errors or conflicts", async () => {
    (findSubmissionConflicts as jest.Mock).mockResolvedValue([]);

    const response = await post(validateRoute, validBody);

    expect(await response.json()).toEqual({ valid: true, errors: [] });
    expect(createExercise).not.toHaveBeenCalled();
  });

  it("returns every schema error", async () => {
    const json = await (await post(validateRoute, { title: "x" })).json();

    expect(json.valid).toBe(false);
    expect(json.errors.length).toBeGreaterThan(1);
  });

  it("returns conflicts for a duplicate or an unknown topic", async () => {
    (findSubmissionConflicts as jest.Mock).mockResolvedValue([
      "Topic not found",
      "An exercise with the same content already exists (x)",
    ]);

    const json = await (await post(validateRoute, validBody)).json();

    expect(json.valid).toBe(false);
    expect(json.errors).toHaveLength(2);
  });
});
