"use client";

import type { UseFormReturn } from "react-hook-form";
import { CheckCircle2 } from "lucide-react";
import type { FinalizedRecord } from "@/shared/types/medicalRecord";
import { Button } from "@/shared/ui";
import { useSessionFinalize } from "../../hooks/useSessionFinalize";
import type { DraftSeal } from "../../lib/recordDraftSaver";
import type { SaveRecordSchema } from "../../schemas";
import { ConfirmFinalizeDialog } from "../ConfirmFinalizeDialog";

interface SessionFinalizeProps {
  form: UseFormReturn<SaveRecordSchema>;
  seal: () => Promise<DraftSeal>;
  release: () => void;
  lock: () => void;
  commissionFor?: string;
  onFinalized: (record: FinalizedRecord) => void;
}

export function SessionFinalize({ commissionFor, ...options }: Readonly<SessionFinalizeProps>) {
  const finalize = useSessionFinalize(options);

  return (
    <div className="flex flex-col sm:items-end">
      <Button type="button" size="lg" className="w-full sm:w-auto" onClick={finalize.request}>
        <CheckCircle2 aria-hidden />
        Finalizar atendimento
      </Button>

      <ConfirmFinalizeDialog
        open={finalize.confirming}
        pending={finalize.pending}
        commissionFor={commissionFor}
        error={finalize.error}
        onConfirm={() => void finalize.confirm()}
        onOpenChange={finalize.changeConfirming}
      />
    </div>
  );
}
