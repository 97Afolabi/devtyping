import { createApiClient } from "../../scripts/agent/api.ts";

const body = {
  title: "t",
  topic: "javascript",
  text: "x",
  source: { kind: "original", origin: "self", license: "original" },
} as const;

describe("createApiClient", () => {
  const fetchMock = jest.fn();
  beforeEach(() => {
    global.fetch = fetchMock;
    fetchMock.mockReset();
  });

  it("sends the key as a bearer token", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ valid: true, errors: [] })),
    );

    await createApiClient("http://x", "key-1").validate(body);

    expect(fetchMock).toHaveBeenCalledWith(
      "http://x/api/exercises/validate",
      expect.objectContaining({
        headers: expect.objectContaining({ authorization: "Bearer key-1" }),
      }),
    );
  });

  it("returns the slug on a created sample", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ ok: true, slug: "s-1" })),
    );

    await expect(
      createApiClient("http://x", "k").submit(body),
    ).resolves.toEqual({
      ok: true,
      slug: "s-1",
    });
  });

  it("returns the status and existing slug on a duplicate", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({ error: "Duplicate", existingSlug: "old" }),
        {
          status: 409,
        },
      ),
    );

    await expect(
      createApiClient("http://x", "k").submit(body),
    ).resolves.toEqual({
      ok: false,
      status: 409,
      error: "Duplicate",
      existingSlug: "old",
    });
  });
});
