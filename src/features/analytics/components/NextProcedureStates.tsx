import { Ban, ListOrdered, MousePointerClick, TriangleAlert, Users } from "lucide-react";
import {
  isRecommendationNotFound,
  isRecommendationRejected,
  isRecommendationUnavailable,
} from "@/shared/lib/analytics/errors";
import { LuxBadge, LuxEmptyState, LuxLoadFailed, LuxRetryButton } from "@/shared/ui";
import { RecommendationFailure } from "./RecommendationStates";

const UNAVAILABLE_MESSAGE = "Tente novamente em alguns instantes.";

export function NextProcedurePrompt() {
  return (
    <LuxEmptyState
      icon={<MousePointerClick className="size-6" />}
      title="Escolha um procedimento"
      message="Veja o que as pacientes desta faixa costumam fazer depois dele."
    />
  );
}

export function NoActiveProcedures() {
  return (
    <LuxEmptyState
      icon={<ListOrdered className="size-6" />}
      title="Nenhum procedimento ativo"
      message="Cadastre ou reative um procedimento para ver as sequências."
    />
  );
}

export function InsufficientSampleState() {
  return (
    <LuxEmptyState
      icon={<Users className="size-6" />}
      title="Amostra insuficiente"
      message="Ainda há poucos casos para indicar um próximo procedimento. Escolha outro procedimento ou outra faixa etária."
    />
  );
}

export function InsufficientSampleNotice() {
  return (
    <div role="note" className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <LuxBadge variant="warning" className="gap-1">
        <TriangleAlert aria-hidden className="size-3" />
        Amostra insuficiente
      </LuxBadge>
      <p className="text-body-sm text-neutral-600">
        Poucos casos nesta clínica: use as sequências como indicação, não como regra
      </p>
    </div>
  );
}

function NoNextProcedureData() {
  return (
    <LuxEmptyState
      icon={<ListOrdered className="size-6" />}
      title="Ainda não há dados suficientes para este recorte"
      message="Escolha outro procedimento ou outra faixa etária."
    />
  );
}

interface NextProcedureFailureProps {
  error: unknown;
  isFetching: boolean;
  onRetry: () => void;
  notFound?: React.ReactNode;
}

export function NextProcedureFailure({
  error,
  isFetching,
  onRetry,
  notFound = <NoNextProcedureData />,
}: Readonly<NextProcedureFailureProps>) {
  if (isRecommendationNotFound(error)) return notFound;

  if (isRecommendationRejected(error)) {
    return (
      <LuxEmptyState
        icon={<Ban className="size-6" />}
        title="Recorte não recomendável"
        message="Este procedimento ou esta faixa etária não tem recomendação disponível. Escolha outro recorte."
      />
    );
  }

  if (isRecommendationUnavailable(error)) {
    return (
      <LuxLoadFailed
        title="Serviço de recomendação indisponível"
        message={UNAVAILABLE_MESSAGE}
        action={<LuxRetryButton isFetching={isFetching} onRetry={onRetry} />}
      />
    );
  }

  return <RecommendationFailure error={error} isFetching={isFetching} onRetry={onRetry} />;
}
