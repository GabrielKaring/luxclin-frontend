"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "./button";

interface LuxPaginationProps {
  page: number;
  lastPage: number;
  perPage: number;
  total: number;
  itemLabel: string;
  onPageChange: (page: number) => void;
}

type PageItem = number | "gap";

function pageItems(page: number, lastPage: number): PageItem[] {
  const shown = new Set([1, lastPage, page - 1, page, page + 1]);
  const pages = [...shown].filter((n) => n >= 1 && n <= lastPage).sort((a, b) => a - b);

  return pages.flatMap((n, index) => (index > 0 && n - pages[index - 1] > 1 ? ["gap" as const, n] : [n]));
}

export function LuxPagination({
  page,
  lastPage,
  perPage,
  total,
  itemLabel,
  onPageChange,
}: Readonly<LuxPaginationProps>) {
  const from = total === 0 ? 0 : (page - 1) * perPage + 1;
  const to = Math.min(page * perPage, total);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-caption">
        Mostrando {from} a {to} de {total} {itemLabel}
      </p>

      {lastPage > 1 && (
        <nav aria-label="Paginação" className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="px-2"
            aria-label="Página anterior"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            <ChevronLeft />
          </Button>

          {pageItems(page, lastPage).map((item, index) =>
            item === "gap" ? (
              <span key={`gap-${index}`} aria-hidden className="px-1 text-neutral-400">
                …
              </span>
            ) : (
              <Button
                key={item}
                variant={item === page ? "secondary" : "ghost"}
                size="sm"
                className="min-w-9"
                aria-label={`Página ${item}`}
                aria-current={item === page ? "page" : undefined}
                onClick={() => onPageChange(item)}
              >
                {item}
              </Button>
            ),
          )}

          <Button
            variant="ghost"
            size="sm"
            className="px-2"
            aria-label="Próxima página"
            disabled={page >= lastPage}
            onClick={() => onPageChange(page + 1)}
          >
            <ChevronRight />
          </Button>
        </nav>
      )}
    </div>
  );
}
