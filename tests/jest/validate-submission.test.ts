import { validateSubmission } from "../../src/lib/server/exercise-parsers";

const validBody = {
  title: "Add numbers",
  topic: "python",
  text: "def add(a, b):\n  return a + b",
  source: { kind: "original", origin: "self", license: "original" },
};

describe("validateSubmission", () => {
  it("accepts a valid body", () => {
    const { errors, value } = validateSubmission(validBody);
    expect(errors).toEqual([]);
    expect(value).toMatchObject({ title: "Add numbers", topicSlug: "python" });
  });

  it("reports every error in one pass", () => {
    const { errors, value } = validateSubmission({
      title: " ",
      difficulty: 9,
      category: "",
      practiceLinks: "nope",
    });
    expect(value).toBeUndefined();
    expect(errors).toEqual(
      expect.arrayContaining([
        "title is required",
        "topic is required",
        "text is required",
        "source is required",
        "difficulty must be 1, 2, or 3",
        "category must be a non-empty string",
      ]),
    );
    expect(errors.length).toBeGreaterThanOrEqual(7);
  });

  it("rejects a body that is not an object", () => {
    expect(validateSubmission("text").errors).toEqual([
      "Request body must be a JSON object",
    ]);
    expect(validateSubmission(null).errors).toHaveLength(1);
    expect(validateSubmission([]).errors).toHaveLength(1);
  });
});
