"use client";

import { AlertTriangle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  LuxLinesSkeleton,
  LuxLoadFailed,
  LuxRetryButton,
} from "@/shared/ui";
import { useCompareSessions } from "../hooks/useMedicalRecords";
import { SessionNotFoundError } from "../lib/errors";
import { ComparePane } from "./ComparePane";

interface CompareModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId: string;
  sessionAId: string;
  sessionBId: string;
}

export function CompareModal({
  open,
  onOpenChange,
  patientId,
  sessionAId,
  sessionBId,
}: Readonly<CompareModalProps>) {
  const { data, isLoading, isError, error, refetch } = useCompareSessions(
    patientId,
    sessionAId,
    sessionBId,
    open
  );

  const sessionMissing = error instanceof SessionNotFoundError;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        motion="fade"
        className="grid h-[92dvh] w-[96vw] max-w-none grid-rows-[auto_auto] overflow-y-auto rounded-panel border-0 bg-ink p-4 text-ink-text shadow-print md:grid-rows-[auto_minmax(0,1fr)] md:overflow-hidden md:p-6 [&>button]:text-ink-text [&>button]:focus-visible:rounded-sm [&>button]:focus-visible:ring-2 [&>button]:focus-visible:ring-ink-text [&>button]:focus-visible:ring-offset-2 [&>button]:focus-visible:ring-offset-ink"
      >
        <DialogHeader className="pr-8">
          <DialogTitle className="text-ink-text">Comparar evolução</DialogTitle>
          <DialogDescription className="text-ink-muted">
            Fotos de antes e depois das duas sessões selecionadas. Com o foco numa foto, as setas
            trocam a foto daquele lado.
          </DialogDescription>
        </DialogHeader>

        {isLoading && (
          <div className="rounded-card bg-ink-soft p-4">
            <LuxLinesSkeleton label="Carregando a comparação" rows={3} />
          </div>
        )}

        {isError && !data && (
          <div className="self-start rounded-card bg-surface p-4 text-neutral-800">
            <LuxLoadFailed
              title={
                sessionMissing
                  ? "Uma das sessões não está mais disponível"
                  : "Não foi possível carregar a comparação"
              }
              message={
                sessionMissing
                  ? "Ela pode ter sido excluída ou não pertencer mais a este paciente."
                  : "As sessões não responderam. Verifique a conexão e tente de novo."
              }
              action={
                sessionMissing ? undefined : <LuxRetryButton size="sm" onRetry={refetch} />
              }
            />
          </div>
        )}

        {data && (
          <div className="flex flex-col gap-3 md:min-h-0">
            {isError && (
              <p className="flex items-center gap-2 rounded-lg bg-warning-bg p-2 text-caption text-warning-fg">
                <AlertTriangle className="size-4 shrink-0" />
                Não foi possível atualizar a comparação. As fotos podem expirar em breve.
              </p>
            )}
            <div className="grid flex-1 grid-cols-1 gap-4 md:min-h-0 md:grid-cols-2">
              <ComparePane session={data.session_a} />
              <ComparePane session={data.session_b} />
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
