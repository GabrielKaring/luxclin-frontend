"use client";

import { Check, Loader2, RotateCcw } from "lucide-react";
import { NetworkError } from "@/shared/api";
import { formatTime } from "@/shared/lib/datetime";
import { HttpLoadError } from "@/shared/lib/http-error";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import { Button } from "@/shared/ui";
import { RECORD_SAVE_FAILED_MESSAGE } from "../../lib/errors";
import type { DraftSaveStatus } from "../../lib/recordDraftSaver";

interface RecordSaveStatusProps {
  status: DraftSaveStatus;
  savedAt: Date | null;
  error?: unknown;
  onRetry: () => void;
}

function failureReason(error: unknown): string | undefined {
  if (error instanceof NetworkError) return error.message;
  if (error instanceof HttpLoadError && error.message !== RECORD_SAVE_FAILED_MESSAGE) {
    return error.message;
  }

  return undefined;
}

function StatusContent({ status, savedAt, error, onRetry }: Readonly<RecordSaveStatusProps>) {
  const timeZone = useClinicTimezone();

  if (status === "pending" || status === "saving") {
    return (
      <span className="inline-flex items-center gap-1.5 text-neutral-600">
        <Loader2 aria-hidden className="size-4 motion-safe:animate-spin" />
        Salvando…
      </span>
    );
  }

  if (status === "failed") {
    const reason = failureReason(error);

    return (
      <>
        <span className="text-danger-fg">
          {reason ? `Não foi possível salvar. ${reason}` : "Não foi possível salvar."}
        </span>
        <Button type="button" variant="outline" size="lg" className="px-4" onClick={onRetry}>
          <RotateCcw aria-hidden />
          Tentar de novo
        </Button>
      </>
    );
  }

  if (status === "saved" && savedAt) {
    return (
      <span className="inline-flex items-center gap-1.5 text-success-fg">
        <Check aria-hidden className="size-4" />
        Salvo às {formatTime(savedAt.toISOString(), timeZone)}
      </span>
    );
  }

  return null;
}

export function RecordSaveStatus(props: Readonly<RecordSaveStatusProps>) {
  return (
    <div aria-live="polite" className="flex min-h-11 flex-wrap items-center gap-2 text-body-sm">
      <StatusContent {...props} />
    </div>
  );
}
