import { describeVerification } from "../../src/components/editor/verification";

const base = {
  message: "Output matches expectedOutput",
  checkedAt: "2026-12-01T00:00:00.000Z",
  contentHash: "h1",
};

describe("describeVerification", () => {
  it("shows not verified when there is no result", () => {
    expect(describeVerification(undefined, "h1")).toEqual({
      text: "Not verified yet",
      tone: "neutral",
    });
  });

  it("shows a pass", () => {
    expect(describeVerification({ ...base, status: "pass" }, "h1").tone).toBe(
      "pass",
    );
  });

  it("shows a fail with the message", () => {
    const label = describeVerification(
      { ...base, status: "fail", message: "Line 2" },
      "h1",
    );
    expect(label).toEqual({ text: "Failed. Line 2", tone: "fail" });
  });

  it("shows a skipped result as neutral", () => {
    expect(
      describeVerification({ ...base, status: "skipped" }, "h1").tone,
    ).toBe("neutral");
  });

  it("marks a result as out of date when the hash changed", () => {
    expect(describeVerification({ ...base, status: "pass" }, "h2")).toEqual({
      text: "Verification is out of date",
      tone: "neutral",
    });
  });
});
