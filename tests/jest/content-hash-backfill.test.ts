import { planBackfill } from "../../src/lib/server/content-hash-backfill";
import { computeContentHash } from "../../src/lib/server/content-hash";

const hashOf = (text: string) => computeContentHash(text);

describe("planBackfill", () => {
  it("plans a hash field and a record for a new exercise", () => {
    const plan = planBackfill([{ slug: "a", text: "x = 1" }], new Map());
    expect(plan.detailUpdates).toEqual([
      { slug: "a", contentHash: hashOf("x = 1") },
    ]);
    expect(plan.hashRecordCreates).toEqual([
      { hash: hashOf("x = 1"), slug: "a" },
    ]);
  });

  it("plans nothing when the backfill already ran", () => {
    const hash = hashOf("x = 1");
    const plan = planBackfill(
      [{ slug: "a", text: "x = 1", contentHash: hash }],
      new Map([[hash, "a"]]),
    );
    expect(plan.detailUpdates).toEqual([]);
    expect(plan.hashRecordCreates).toEqual([]);
    expect(plan.duplicateGroups).toEqual([]);
  });

  it("reports duplicates and gives the record to the first slug", () => {
    const plan = planBackfill(
      [
        { slug: "b", text: "x = 1\r\n" },
        { slug: "a", text: "x = 1  " },
      ],
      new Map(),
    );
    expect(plan.duplicateGroups).toEqual([
      { hash: hashOf("x = 1"), slugs: ["a", "b"] },
    ]);
    expect(plan.hashRecordCreates).toEqual([
      { hash: hashOf("x = 1"), slug: "a" },
    ]);
    expect(plan.detailUpdates).toHaveLength(2);
  });

  it("keeps an existing record that points to a duplicate", () => {
    const hash = hashOf("x = 1");
    const plan = planBackfill(
      [
        { slug: "a", text: "x = 1" },
        { slug: "b", text: "x = 1" },
      ],
      new Map([[hash, "b"]]),
    );
    expect(plan.hashRecordCreates).toEqual([]);
    expect(plan.staleRecords).toEqual([]);
  });

  it("reports a record that points to different content", () => {
    const hash = hashOf("x = 1");
    const plan = planBackfill(
      [{ slug: "a", text: "x = 1" }],
      new Map([[hash, "gone"]]),
    );
    expect(plan.staleRecords).toEqual([{ hash, recordSlug: "gone" }]);
    expect(plan.hashRecordCreates).toEqual([]);
  });

  it("skips exercises without text", () => {
    const plan = planBackfill(
      [{ slug: "a" }, { slug: "b", text: "  " }],
      new Map(),
    );
    expect(plan.skipped).toEqual(["a", "b"]);
    expect(plan.detailUpdates).toEqual([]);
  });

  it("repairs a wrong stored hash", () => {
    const plan = planBackfill(
      [{ slug: "a", text: "x = 1", contentHash: "old" }],
      new Map(),
    );
    expect(plan.detailUpdates).toEqual([
      { slug: "a", contentHash: hashOf("x = 1") },
    ]);
  });
});
