import { paginate } from "../../src/lib/pagination";

const items = Array.from({ length: 24 }, (_, i) => i + 1);

describe("paginate", () => {
  it("returns the first 10 items on page 1", () => {
    const result = paginate(items, 1, 10);

    expect(result.items).toEqual(items.slice(0, 10));
    expect(result).toMatchObject({
      page: 1,
      totalPages: 3,
      total: 24,
      first: 1,
      last: 10,
    });
  });

  it("returns the remaining items on the last page", () => {
    const result = paginate(items, 3, 10);

    expect(result.items).toEqual([21, 22, 23, 24]);
    expect(result).toMatchObject({ page: 3, first: 21, last: 24 });
  });

  it("uses one page for exactly 10 items", () => {
    expect(paginate(items.slice(0, 10), 1, 10).totalPages).toBe(1);
  });

  it("uses two pages for 11 items", () => {
    expect(paginate(items.slice(0, 11), 2, 10).items).toEqual([11]);
  });

  it("clamps a page that is too high or too low", () => {
    expect(paginate(items, 99, 10).page).toBe(3);
    expect(paginate(items, 0, 10).page).toBe(1);
    expect(paginate(items, -4, 10).page).toBe(1);
    expect(paginate(items, Number.NaN, 10).page).toBe(1);
  });

  it("handles an empty list", () => {
    expect(paginate([], 1, 10)).toEqual({
      items: [],
      page: 1,
      totalPages: 1,
      total: 0,
      first: 0,
      last: 0,
    });
  });
});
