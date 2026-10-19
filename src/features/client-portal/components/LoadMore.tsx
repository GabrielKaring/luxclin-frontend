"use client";

import { Button } from "@/shared/ui";

interface LoadMoreProps {
  hasNextPage: boolean;
  isError: boolean;
  isFetching: boolean;
  errorMessage: string;
  onLoadMore: () => void;
  onRetry: () => void;
}

function buttonLabel(isFetching: boolean, isError: boolean): string {
  if (isFetching) return "Carregando…";
  if (isError) return "Tentar novamente";

  return "Carregar mais";
}

export function LoadMore({
  hasNextPage,
  isError,
  isFetching,
  errorMessage,
  onLoadMore,
  onRetry,
}: Readonly<LoadMoreProps>) {
  if (!hasNextPage && !isError) return null;

  return (
    <div className="flex flex-col items-center gap-2">
      {isError && <span className="text-body-sm text-danger-fg">{errorMessage}</span>}
      <Button
        variant="outline"
        size="sm"
        className="w-full"
        disabled={isFetching}
        onClick={() => (isError ? onRetry() : onLoadMore())}
      >
        {buttonLabel(isFetching, isError)}
      </Button>
    </div>
  );
}
