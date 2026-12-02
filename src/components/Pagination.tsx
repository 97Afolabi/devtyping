"use client";

const BUTTON_CLASS =
  "border border-gray-400 text-gray-700 py-1 px-3 rounded-sm hover:bg-gray-100 disabled:opacity-50 disabled:hover:bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600";

export default function Pagination({
  label,
  page,
  totalPages,
  first,
  last,
  total,
  onPageChange,
}: {
  label: string;
  page: number;
  totalPages: number;
  first: number;
  last: number;
  total: number;
  onPageChange: (page: number) => void;
}) {
  if (totalPages <= 1) {
    return null;
  }

  return (
    <nav
      aria-label={label}
      className="flex items-center justify-between gap-3 mt-4 text-sm text-gray-700"
    >
      <p aria-live="polite">
        Showing {first} to {last} of {total}
      </p>
      <div className="flex items-center gap-3">
        <button
          type="button"
          className={BUTTON_CLASS}
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          Previous
        </button>
        <span>
          Page {page} of {totalPages}
        </span>
        <button
          type="button"
          className={BUTTON_CLASS}
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </button>
      </div>
    </nav>
  );
}
