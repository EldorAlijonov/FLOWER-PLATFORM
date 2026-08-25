import { ChevronLeft, ChevronRight } from 'lucide-react';

type ServicePaginationProps = {
  page: number;
  pageSize: number;
  totalItems: number;
  pageSizeOptions?: number[];
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
};

export function ServicePagination({
  page,
  pageSize,
  totalItems,
  pageSizeOptions = [20, 50, 100],
  onPageChange,
  onPageSizeChange,
}: ServicePaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const currentPage = Math.min(Math.max(page, 1), totalPages);
  const start = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const end = Math.min(currentPage * pageSize, totalItems);
  const pages = buildPageList(currentPage, totalPages);

  return (
    <div className="flex shrink-0 flex-col gap-3 border-t border-ink-200 bg-[#d7e2d9] px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-ink-600">
          {start}-{end} / {totalItems}
        </p>
        {onPageSizeChange ? (
          <label className="flex items-center gap-2 text-ink-600">
            <span className="sr-only">Sahifa hajmi</span>
            <select
              className="h-9 rounded-md border border-ink-200 bg-[#dfe8df] px-2 text-sm font-semibold text-ink-700 outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-100"
              onChange={(event) => onPageSizeChange(Number(event.target.value))}
              value={pageSize}
            >
              {pageSizeOptions.map((option) => (
                <option key={option} value={option}>
                  {option} ta
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          className="inline-flex h-9 items-center gap-2 rounded-md border border-ink-200 px-3 font-semibold text-ink-700 transition hover:bg-[#cbd9ce] disabled:cursor-not-allowed disabled:opacity-50"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          type="button"
        >
          <ChevronLeft aria-hidden="true" size={16} />
          Oldingi
        </button>
        {pages.map((item, index) =>
          item === 'ellipsis' ? (
            <span className="px-1 font-semibold text-ink-500" key={`${item}-${index}`}>
              ...
            </span>
          ) : (
            <button
              aria-current={item === currentPage ? 'page' : undefined}
              className={`h-9 min-w-9 rounded-md border px-3 font-semibold transition ${
                item === currentPage
                  ? 'border-brand-700 bg-brand-700 text-white'
                  : 'border-ink-200 text-ink-700 hover:bg-[#cbd9ce]'
              }`}
              key={item}
              onClick={() => onPageChange(item)}
              type="button"
            >
              {item}
            </button>
          ),
        )}
        <button
          className="inline-flex h-9 items-center gap-2 rounded-md border border-ink-200 px-3 font-semibold text-ink-700 transition hover:bg-[#cbd9ce] disabled:cursor-not-allowed disabled:opacity-50"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          type="button"
        >
          Keyingi
          <ChevronRight aria-hidden="true" size={16} />
        </button>
      </div>
    </div>
  );
}

function buildPageList(currentPage: number, totalPages: number) {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const pages = new Set([1, totalPages, currentPage - 1, currentPage, currentPage + 1]);
  const normalized = [...pages]
    .filter((page) => page >= 1 && page <= totalPages)
    .sort((a, b) => a - b);
  const result: Array<number | 'ellipsis'> = [];

  normalized.forEach((page, index) => {
    const previous = normalized[index - 1];
    if (previous && page - previous > 1) {
      result.push('ellipsis');
    }
    result.push(page);
  });

  return result;
}
