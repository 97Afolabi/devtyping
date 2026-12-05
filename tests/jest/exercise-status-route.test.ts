import { POST } from "../../src/app/api/exercises/[slug]/status/route";
import { requireAdminUser } from "../../src/lib/server/firebase-auth";
import { setExerciseStatus } from "../../src/lib/server/firestore-admin";
import { refreshContentPages } from "../../src/lib/server/refresh-content";

jest.mock("../../src/lib/server/firebase-auth");
jest.mock("../../src/lib/server/firestore-admin");
jest.mock("../../src/lib/server/refresh-content");

const context = { params: Promise.resolve({ slug: "s1" }) };

function post(body: unknown) {
  return POST(
    new Request("http://localhost/api/exercises/s1/status", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    context,
  );
}

describe("POST /api/exercises/[slug]/status", () => {
  beforeEach(() => {
    (requireAdminUser as jest.Mock).mockResolvedValue({ username: "admin" });
    (setExerciseStatus as jest.Mock).mockResolvedValue({
      isActive: true,
      topicSlug: "aspnet",
      changed: true,
    });
  });

  it("rejects a body without a boolean isActive", async () => {
    for (const body of [{}, { isActive: "true" }, "not json"]) {
      const response = await post(body);
      expect(response.status).toBe(400);
    }
    expect(setExerciseStatus).not.toHaveBeenCalled();
  });

  it("sets the requested state and refreshes the pages", async () => {
    const response = await post({ isActive: true });

    expect(setExerciseStatus).toHaveBeenCalledWith("s1", true);
    expect(refreshContentPages).toHaveBeenCalledTimes(1);
    expect(await response.json()).toEqual({
      ok: true,
      isActive: true,
      topicSlug: "aspnet",
      changed: true,
    });
  });

  it("does not refresh the pages when nothing changed", async () => {
    (setExerciseStatus as jest.Mock).mockResolvedValue({
      isActive: true,
      topicSlug: "aspnet",
      changed: false,
    });

    const response = await post({ isActive: true });

    expect(response.status).toBe(200);
    expect(refreshContentPages).not.toHaveBeenCalled();
  });

  it("returns 404 for an unknown sample", async () => {
    (setExerciseStatus as jest.Mock).mockRejectedValue(
      new Error("Exercise not found"),
    );

    const response = await post({ isActive: true });

    expect(response.status).toBe(404);
  });

  it("returns 403 for a user who is not an admin", async () => {
    (requireAdminUser as jest.Mock).mockRejectedValue(new Error("Forbidden"));

    const response = await post({ isActive: true });

    expect(response.status).toBe(403);
    expect(setExerciseStatus).not.toHaveBeenCalled();
  });
});
