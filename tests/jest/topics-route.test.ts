import { GET } from "../../src/app/api/topics/route";
import { listActiveTopics } from "../../src/lib/server/firestore-read";

jest.mock("../../src/lib/server/firestore-read", () => ({
  listActiveTopics: jest.fn(),
}));
jest.mock("../../src/lib/server/firebase-auth", () => ({}));
jest.mock("../../src/lib/server/firestore-admin", () => ({}));

describe("GET /api/topics", () => {
  it("returns the topic list", async () => {
    const topics = [
      {
        slug: "python",
        title: "Python",
        summary: "",
        countActive: 2,
        countInactive: 1,
      },
    ];
    (listActiveTopics as jest.Mock).mockResolvedValue(topics);

    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ topics });
  });

  it("returns 500 when the read fails", async () => {
    (listActiveTopics as jest.Mock).mockRejectedValue(new Error("down"));

    expect((await GET()).status).toBe(500);
  });
});
