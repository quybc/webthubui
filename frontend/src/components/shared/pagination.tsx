type PaginationProps = {
  currentPage?: number;
  totalPages?: number;
};

export default function Pagination({
  currentPage = 1,
  totalPages = 5,
}: PaginationProps) {
  return (
    <div className="flex items-center justify-end gap-2">
      <button
        type="button"
        className="rounded-md border border-border bg-white px-3 py-1 text-sm text-neutral-500 disabled:opacity-50"
        disabled={currentPage <= 1}
      >
        Trước
      </button>
      <span className="rounded-md border border-primary bg-accent px-3 py-1 text-sm font-semibold text-primary">
        {currentPage}/{totalPages}
      </span>
      <button
        type="button"
        className="rounded-md border border-border bg-white px-3 py-1 text-sm text-neutral-500 disabled:opacity-50"
        disabled={currentPage >= totalPages}
      >
        Sau
      </button>
    </div>
  );
}
