"use client";

import { useState } from "react";
import { LuxLoadFailed, LuxPagination, LuxRefreshFailed, LuxRetryButton } from "@/shared/ui";
import { useCommissions } from "../hooks/useCommissions";
import { FinancialPayloadError } from "@/shared/lib/financial/errors";
import { isAccessDenied, isUserRetryable, throttleMessage } from "@/shared/lib/http-error";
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
  const totals = useCommissions(period, 1, professionalId);
  const clinicTotals = useCommissions(period);

  const lastPage = data?.page.last_page ?? 1;
  const filtered = Boolean(professionalId);
  const retry = <LuxRetryButton isFetching={isFetching} onRetry={refetch} />;
  const reason = error instanceof FinancialPayloadError ? error.message : throttleMessage(error);

  return (
    <>
      {isError && (!data || isAccessDenied(error)) ? (
        <LuxLoadFailed
          message={reason ?? "Não foi possível carregar o extrato de comissões."}
          action={retry}
        />
      ) : (
        <div className="space-y-4">
          <LuxRefreshFailed
            failed={isError}
            message="Não foi possível atualizar o extrato de comissões. Você está vendo os últimos dados carregados."
            detail={reason}
            action={isUserRetryable(error) ? retry : undefined}
          />

          <CommissionsSummary
            own={{ totals: totals.data?.totals, failed: totals.isError }}
            clinic={{ totals: clinicTotals.data?.totals, failed: clinicTotals.isError }}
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
