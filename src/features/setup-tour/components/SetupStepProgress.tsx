"use client";

import type { UseQueryResult } from "@tanstack/react-query";
import { failureMessage, isUserRetryable } from "@/shared/lib/http-error";
import { LuxBadge, LuxRefreshFailed, LuxRetryButton, LuxSkeleton } from "@/shared/ui";
import { stepProgress, type SetupGuide, type SetupStepKey } from "../lib/setupGuide";

interface SetupStepProgressProps {
  setupKey: SetupStepKey;
  tourKeys: readonly SetupStepKey[];
  guide: UseQueryResult<SetupGuide>;
}

export function SetupStepProgress({ setupKey, tourKeys, guide }: Readonly<SetupStepProgressProps>) {
  const { data, error, isFetching, refetch } = guide;

  if (data) {
    const progress = stepProgress(data, setupKey, tourKeys);
    if (!progress) return null;

    return (
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {progress.completed ? (
          <LuxBadge variant="success" dot>
            Concluído
          </LuxBadge>
        ) : (
          <LuxBadge variant="warning" dot>
            Pendente
          </LuxBadge>
        )}
        {progress.next && <LuxBadge variant="primary">Próximo passo</LuxBadge>}
      </div>
    );
  }

  if (error) {
    return (
      <div className="mt-3">
        <LuxRefreshFailed
          failed
          message="Não foi possível carregar o progresso"
          detail={failureMessage(error)}
          action={
            isUserRetryable(error) ? (
              <LuxRetryButton size="sm" isFetching={isFetching} onRetry={() => void refetch()} />
            ) : undefined
          }
        />
      </div>
    );
  }

  return (
    <output className="mt-3 block">
      <span className="sr-only">Carregando o progresso</span>
      <LuxSkeleton className="h-5 w-20" />
    </output>
  );
}
