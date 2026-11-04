"use client";

import { useState } from "react";
import { isAccessDenied } from "@/shared/lib/http-error";
import {
  AccessDeniedNotice,
  LuxEmptyState,
  LuxLinesSkeleton,
  LuxLoadFailed,
  LuxPagination,
  LuxRetryButton,
  LuxSegmentedControl,
} from "@/shared/ui";
import { leavesPreview, useClientImportRows } from "../hooks/useClientImportRows";
import type { ImportColumn, ImportRowStatus } from "../lib/clientImport";
import { ImportRowsTable } from "./ImportRowsTable";

type RowsFilter = "all" | Exclude<ImportRowStatus, "imported">;

const FILTER_OPTIONS: readonly { value: RowsFilter; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "valid", label: "Válidas" },
  { value: "duplicated", label: "Duplicadas" },
  { value: "rejected", label: "Recusadas" },
];

interface ImportRowsBrowserProps {
  importId: string;
  columns: ImportColumn[];
}

export function ImportRowsBrowser({ importId, columns }: Readonly<ImportRowsBrowserProps>) {
  const [filter, setFilter] = useState<RowsFilter>("all");
  const [page, setPage] = useState(1);
  const rows = useClientImportRows(importId, {
    status: filter === "all" ? null : filter,
    page,
  });

  function changeFilter(next: RowsFilter) {
    setFilter(next);
    setPage(1);
  }

  function renderRows() {
    if (rows.isPending || (rows.data === undefined && leavesPreview(rows.error))) {
      return <LuxLinesSkeleton label="Carregando as linhas da prévia" />;
    }

    if (rows.isError && rows.data === undefined) {
      if (isAccessDenied(rows.error)) return <AccessDeniedNotice error={rows.error} />;

      return (
        <LuxLoadFailed
          title="Não foi possível carregar as linhas da prévia"
          action={<LuxRetryButton isFetching={rows.isFetching} onRetry={rows.refetch} />}
        />
      );
    }

    if (rows.data.data.length === 0) {
      return (
        <LuxEmptyState
          variant="no-results"
          title="Nenhuma linha com este filtro"
          message="Escolha outro filtro para ver as demais linhas do arquivo."
        />
      );
    }

    return (
      <>
        <ImportRowsTable columns={columns} rows={rows.data.data} />
        <LuxPagination
          page={rows.data.meta.current_page}
          lastPage={rows.data.meta.last_page}
          perPage={rows.data.meta.per_page}
          total={rows.data.meta.total}
          itemLabel="linhas"
          busy={rows.isFetching}
          onPageChange={setPage}
        />
      </>
    );
  }

  return (
    <div className="min-w-0 space-y-3">
      <div className="max-w-full overflow-x-auto">
        <LuxSegmentedControl
          label="Filtrar linhas por situação"
          value={filter}
          options={FILTER_OPTIONS}
          onValueChange={changeFilter}
        />
      </div>
      {renderRows()}
    </div>
  );
}
