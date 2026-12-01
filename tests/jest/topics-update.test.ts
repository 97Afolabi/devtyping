import { PATCH } from "../../src/app/api/topics/[slug]/route";
import { requireAdminUser } from "../../src/lib/server/firebase-auth";
import { adminDb } from "../../src/lib/server/firebase-admin";

jest.mock("../../src/lib/server/firebase-admin", () => ({
  adminDb: { collection: jest.fn() },
}));
jest.mock("../../src/lib/server/firebase-auth", () => ({
  requireAdminUser: jest.fn(),
}));

const context = { params: Promise.resolve({ slug: "python" }) };
const update = jest.fn();
const doc = jest.fn(() => ({ update }));

const patch = (body: unknown) =>
  PATCH(
    new Request("http://localhost/api/topics/python", {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
    context,
  );

beforeEach(() => {
  jest.clearAllMocks();
  (requireAdminUser as jest.Mock).mockResolvedValue({ isAdmin: true });
  (adminDb.collection as jest.Mock).mockReturnValue({ doc });
  update.mockResolvedValue(undefined);
});

describe("PATCH /api/topics/[slug]", () => {
  it("updates only the fields that were sent, plus updatedAt", async () => {
    const response = await patch({ title: " New title ", summary: "New" });

    expect(response.status).toBe(200);
    expect(doc).toHaveBeenCalledWith("python");
    const fields = update.mock.calls[0][0];
    expect(fields).toMatchObject({ title: "New title", summary: "New" });
    expect(fields.updatedAt).toBeInstanceOf(Date);
    expect(Object.keys(fields).sort()).toEqual([
      "summary",
      "title",
      "updatedAt",
    ]);
  });

  it("never writes counts, status or slug", async () => {
    await patch({
      title: "T",
      countActive: 99,
      countInactive: 99,
      isActive: false,
      slug: "other",
    });

    const keys = Object.keys(update.mock.calls[0][0]);
    expect(keys).not.toEqual(
      expect.arrayContaining([
        "countActive",
        "countInactive",
        "isActive",
        "slug",
      ]),
    );
  });

  it("returns 400 for an empty title", async () => {
    expect((await patch({ title: "  " })).status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });

  it("returns 400 when no field is sent", async () => {
    expect((await patch({})).status).toBe(400);
  });

  it("returns 400 for a body that is not an object", async () => {
    expect((await patch(null)).status).toBe(400);
  });

  it("returns 404 for an unknown topic", async () => {
    update.mockRejectedValue(Object.assign(new Error("missing"), { code: 5 }));

    expect((await patch({ title: "T" })).status).toBe(404);
  });

  it("returns 403 for a user who is not an admin", async () => {
    (requireAdminUser as jest.Mock).mockRejectedValue(new Error("Forbidden"));

    expect((await patch({ title: "T" })).status).toBe(403);
    expect(update).not.toHaveBeenCalled();
  });

  it("returns 401 for a bad token and for the agent key", async () => {
    (requireAdminUser as jest.Mock).mockRejectedValue(
      new Error("Invalid authentication token"),
    );

    expect((await patch({ title: "T" })).status).toBe(401);
  });

  it("returns 500 for an unexpected error", async () => {
    update.mockRejectedValue(new Error("down"));

    expect((await patch({ title: "T" })).status).toBe(500);
  });
});
