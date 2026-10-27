"use client";

import { FinancialPayloadError } from "@/shared/lib/financial/errors";
import { isUserRetryable, throttleMessage } from "@/shared/lib/http-error";
import { cn } from "@/shared/lib/utils";
import { CARD_FRAME, LuxBlockSkeleton, LuxLoadFailed, LuxRetryButton } from "@/shared/ui";
import { CHART_FRAME } from "@/shared/ui/charts";

interface ChartStateProps {
  errorTitle: string;
  isPending: boolean;
  isError: boolean;
  error: unknown;
  onRetry: () => void;
  children?: React.ReactNode;
}

interface FinancialChartCardProps extends ChartStateProps {
  title: string;
  subtitle: string;
}

export function FinancialChartCard({
  title,
  subtitle,
  ...state
}: Readonly<FinancialChartCardProps>) {
  return (
    <section aria-label={title} className={cn(CARD_FRAME, "space-y-3 p-5")}>
      <div>
        <h3 className="text-h2">{title}</h3>
        <p className="text-body-sm text-neutral-600">{subtitle}</p>
      </div>

      <div className={cn("flex flex-col justify-center", CHART_FRAME)}>
        <ChartState {...state} loadingLabel={`Carregando o gráfico de ${title.toLowerCase()}`} />
      </div>
    </section>
  );
}

function ChartState({
  errorTitle,
  isPending,
  isError,
  error,
  onRetry,
  children,
  loadingLabel,
}: Readonly<ChartStateProps & { loadingLabel: string }>) {
  if (isError) {
    return (
      <LuxLoadFailed
        title={errorTitle}
        message={
          error instanceof FinancialPayloadError
            ? error.message
            : (throttleMessage(error) ?? "O restante do painel continua disponível.")
        }
        action={isUserRetryable(error) ? <LuxRetryButton onRetry={onRetry} /> : undefined}
      />
    );
  }

  if (isPending || children == null) {
    return <LuxBlockSkeleton label={loadingLabel} className={cn("w-full", CHART_FRAME)} />;
  }

  return children;
}
