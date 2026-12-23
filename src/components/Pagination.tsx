import { ChevronLeft, ChevronRight } from "lucide-react";
import { translator } from "../lib/i18n";
const tr = translator("common");
export function Pagination({
  page,
  pages,
  setPage,
}: {
  page: number;
  pages: number;
  setPage: (page: number) => void;
}) {
  if (pages <= 1) return null;
  return (
    <div className="actions pagination">
      <button
        className="secondary"
        aria-label={tr("Previous page")}
        disabled={page === 1}
        onClick={() => setPage(page - 1)}
      >
        <ChevronLeft size={16} />
      </button>
      <span>{tr("Page {0} of {1}", page, pages)}</span>
      <button
        className="secondary"
        aria-label={tr("Next page")}
        disabled={page === pages}
        onClick={() => setPage(page + 1)}
      >
        <ChevronRight size={16} />
      </button>
    </div>
  );
}
