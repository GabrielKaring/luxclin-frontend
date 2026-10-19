"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "./button";

interface LuxPaginationProps {
  page: number;
  lastPage: number;
  perPage: number;
  total: number;
  itemLabel: string;
  busy?: boolean;
  onPageChange: (page: number) => void;
}

type PageItem = number | `gap-${number}`;

function pageItems(page: number, lastPage: number): PageItem[] {
  const shown = new Set([1, lastPage, page - 1, page, page + 1]);
  const pages = [...shown].filter((n) => n >= 1 && n <= lastPage).sort((a, b) => a - b);

  return pages.flatMap((n, index): PageItem[] =>
    index > 0 && n - pages[index - 1] > 1 ? [`gap-${n}`, n] : [n],
  );
}

export function LuxPagination({
  page,
  lastPage,
  perPage,
  total,
  itemLabel,
  busy = false,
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
            type="button"
            variant="ghost"
            size="sm"
            className="px-2"
            aria-label="Página anterior"
            disabled={busy || page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            <ChevronLeft />
          </Button>

          {pageItems(page, lastPage).map((item) =>
            typeof item === "string" ? (
              <span key={item} aria-hidden className="px-1 text-neutral-400">
                …
              </span>
            ) : (
              <Button
                key={item}
                type="button"
                variant={item === page ? "secondary" : "ghost"}
                size="sm"
                className="min-w-9"
                aria-label={`Página ${item}`}
                aria-current={item === page ? "page" : undefined}
                disabled={busy}
                onClick={() => onPageChange(item)}
              >
                {item}
              </Button>
            ),
          )}

          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="px-2"
            aria-label="Próxima página"
            disabled={busy || page >= lastPage}
            onClick={() => onPageChange(page + 1)}
          >
            <ChevronRight />
          </Button>
        </nav>
      )}
    </div>
  );
}
