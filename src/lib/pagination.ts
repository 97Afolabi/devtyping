export interface Page<T> {
  items: T[];
  page: number;
  totalPages: number;
  total: number;
  // 1-based position of the first and last item on the page. Both are 0 when empty.
  first: number;
  last: number;
}

// The page number is clamped, so a stale value never gives an empty page.
export function paginate<T>(
  items: T[],
  page: number,
  pageSize: number,
): Page<T> {
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, Math.floor(page) || 1), totalPages);
  const start = (current - 1) * pageSize;
  const pageItems = items.slice(start, start + pageSize);

  return {
    items: pageItems,
    page: current,
    totalPages,
    total,
    first: pageItems.length ? start + 1 : 0,
    last: pageItems.length ? start + pageItems.length : 0,
  };
}
