import { MousePointerClick, Sparkles } from "lucide-react";
import { isRecommendationNotFound } from "@/shared/lib/analytics/errors";
import {
  accessRestriction,
  failureMessage,
  isForbidden,
  isUserRetryable,
} from "@/shared/lib/http-error";
import {
  AccessRestrictionNotice,
  LuxAccessDenied,
  LuxEmptyState,
  LuxLoadFailed,
  LuxRetryButton,
  LuxSkeleton,
} from "@/shared/ui";
import { ACCESS_DENIED_MESSAGE } from "../lib/recommendation";

const SKELETON_ROWS = 3;

const UNAVAILABLE_MESSAGE = "Tente novamente em alguns instantes.";

export function RecommendationSkeleton({ label }: Readonly<{ label: string }>) {
  return (
    <output className="block space-y-4">
      <span className="sr-only">{label}</span>
      <LuxSkeleton className="h-5 w-48 max-w-full" />
      {Array.from({ length: SKELETON_ROWS }, (_, row) => (
        <div key={row} className="flex items-start gap-3">
          <LuxSkeleton className="size-7 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <LuxSkeleton className="h-4 w-56 max-w-full" />
            <LuxSkeleton className="h-3 w-full" />
          </div>
        </div>
      ))}
    </output>
  );
}

export function RecommendationPrompt({ message }: Readonly<{ message: string }>) {
  return (
    <LuxEmptyState
      icon={<MousePointerClick className="size-6" />}
      title="Escolha uma paciente ou uma faixa etária"
      message={message}
    />
  );
}

export function NoRecommendationData() {
  return (
    <LuxEmptyState
      icon={<Sparkles className="size-6" />}
      title="Ainda não há dados suficientes para este recorte"
      message="Escolha outra paciente ou outra faixa etária."
    />
  );
}

interface RecommendationFailureProps {
  error: unknown;
  isFetching: boolean;
  onRetry: () => void;
}

export function RecommendationFailure({
  error,
  isFetching,
  onRetry,
}: Readonly<RecommendationFailureProps>) {
  if (isRecommendationNotFound(error)) return <NoRecommendationData />;

  const restriction = accessRestriction(error);

  if (restriction) return <AccessRestrictionNotice restriction={restriction} />;

  if (isForbidden(error)) return <LuxAccessDenied message={ACCESS_DENIED_MESSAGE} />;

  return (
    <LuxLoadFailed
      title="Serviço de análise indisponível"
      message={failureMessage(error) ?? UNAVAILABLE_MESSAGE}
      action={
        isUserRetryable(error) ? (
          <LuxRetryButton isFetching={isFetching} onRetry={onRetry} />
        ) : undefined
      }
    />
  );
}
