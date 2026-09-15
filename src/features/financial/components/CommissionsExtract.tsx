"use client";

import { useState } from "react";
import { LuxLoadFailed, LuxPagination, LuxRetryButton } from "@/shared/ui";
import { useCommissions, useCommissionsSummary } from "../hooks/useCommissions";
import { FinancialPayloadError } from "@/shared/lib/financial/errors";
import { throttleMessage } from "@/shared/lib/http-error";
import { CommissionsSummary } from "./CommissionsSummary";
import { CommissionsTable } from "./CommissionsTable";

interface CommissionsExtractProps {
  period: string;
  professionalId: string;
  showProfessional: boolean;
}

export function CommissionsExtract({
  period,
  professionalId,
  showProfessional,
}: Readonly<CommissionsExtractProps>) {
  const [page, setPage] = useState(1);
  const [pagedFilters, setPagedFilters] = useState({ period, professionalId });

  if (period !== pagedFilters.period || professionalId !== pagedFilters.professionalId) {
    setPagedFilters({ period, professionalId });
    setPage(1);
  }

  const { data, isPending, isFetching, isError, error, refetch } = useCommissions(
    period,
    page,
    professionalId,
  );
  const totals = useCommissionsSummary(period, professionalId);
  const clinicTotals = useCommissionsSummary(period);

  const lastPage = data?.page.last_page ?? 1;
  const filtered = Boolean(professionalId);

  return (
    <>
      {isError ? (
        <LuxLoadFailed
          message={
            error instanceof FinancialPayloadError
              ? error.message
              : (throttleMessage(error) ?? "Não foi possível carregar o extrato de comissões.")
          }
          action={<LuxRetryButton isFetching={isFetching} onRetry={refetch} />}
        />
      ) : (
        <div className="space-y-4">
          <CommissionsSummary
            totals={totals}
            clinicTotals={clinicTotals}
            filtered={filtered}
          />

          <CommissionsTable
            commissions={data?.commissions ?? []}
            showProfessional={showProfessional}
            isLoading={isPending}
            filtered={filtered}
            paged={lastPage > 1}
          />

          {data && data.page.total > 0 && (
            <LuxPagination
              page={data.page.current_page}
              lastPage={lastPage}
              perPage={data.page.per_page}
              total={data.page.total}
              itemLabel="comissões"
              busy={isFetching}
              onPageChange={setPage}
            />
          )}
        </div>
      )}
    </>
  );
}
