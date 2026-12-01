import { POST } from "../../src/app/api/topics/route";
import { requireAdminUser } from "../../src/lib/server/firebase-auth";
import {
  createTopic,
  TopicExistsError,
} from "../../src/lib/server/firestore-admin";
import { adminDb } from "../../src/lib/server/firebase-admin";

jest.mock("../../src/lib/server/firebase-admin", () => ({
  adminDb: { collection: jest.fn() },
}));
jest.mock("../../src/lib/server/firebase-auth", () => ({
  requireAdminUser: jest.fn(),
}));

const input = { title: "Python Basics", summary: "s", description: "d" };

describe("createTopic", () => {
  const create = jest.fn();
  const doc = jest.fn(() => ({ create }));

  beforeEach(() => {
    jest.clearAllMocks();
    (adminDb.collection as jest.Mock).mockReturnValue({ doc });
  });

  it("creates the topic with zero counts", async () => {
    create.mockResolvedValue(undefined);

    await createTopic(input);

    expect(doc).toHaveBeenCalledWith("python-basics");
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        slug: "python-basics",
        countActive: 0,
        countInactive: 0,
      }),
    );
  });

  it("throws TopicExistsError when the slug exists", async () => {
    create.mockRejectedValue(Object.assign(new Error("exists"), { code: 6 }));

    await expect(createTopic(input)).rejects.toBeInstanceOf(TopicExistsError);
  });

  it("passes other errors through", async () => {
    create.mockRejectedValue(new Error("network"));

    await expect(createTopic(input)).rejects.toThrow("network");
  });
});

describe("POST /api/topics", () => {
  const post = (body: unknown) =>
    POST(
      new Request("http://localhost/api/topics", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    );
  const create = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (requireAdminUser as jest.Mock).mockResolvedValue({ isAdmin: true });
    (adminDb.collection as jest.Mock).mockReturnValue({
      doc: () => ({ create }),
    });
  });

  it("returns 409 for an existing topic", async () => {
    create.mockRejectedValue(Object.assign(new Error("exists"), { code: 6 }));

    const response = await post(input);

    expect(response.status).toBe(409);
    expect((await response.json()).error).toMatch(/already exists/);
  });

  it("returns 200 for a new topic", async () => {
    create.mockResolvedValue(undefined);

    expect((await post(input)).status).toBe(200);
  });

  it("returns 403 for a user who is not an admin", async () => {
    (requireAdminUser as jest.Mock).mockRejectedValue(new Error("Forbidden"));

    expect((await post(input)).status).toBe(403);
    expect(create).not.toHaveBeenCalled();
  });
});
