"use client";

import { useState } from "react";
import type { UseFormReturn } from "react-hook-form";
import { FieldSaveError } from "@/shared/api";
import { useMutationErrorToast } from "@/shared/hooks/useMutationErrorToast";
import { accessDenialCode } from "@/shared/lib/billing/access-denial";
import { errorCode, failureMessage, networkMessage } from "@/shared/lib/http-error";
import type { FinalizedRecord } from "@/shared/types/medicalRecord";
import type { DraftSeal } from "../lib/recordDraftSaver";
import { finalizeRecordSchema, type SaveRecordSchema } from "../schemas";
import { useFinalizeRecord } from "./useMedicalRecords";

const SAVE_FAILED_MESSAGE = "Não foi possível salvar o registro antes de finalizar. Tente de novo.";

const FINALIZE_FAILED_MESSAGE = "Não foi possível finalizar o atendimento. Tente de novo.";

function finalizeFailureMessage(failure: unknown): string {
  const network = networkMessage(failure);
  if (network !== undefined) return network;
  if (failure instanceof FieldSaveError) return FINALIZE_FAILED_MESSAGE;

  return failureMessage(failure) ?? FINALIZE_FAILED_MESSAGE;
}

interface SessionFinalizeOptions {
  form: UseFormReturn<SaveRecordSchema>;
  seal: () => Promise<DraftSeal>;
  release: () => void;
  lock: () => void;
  onFinalized: (record: FinalizedRecord) => void;
}

export function useSessionFinalize({ form, seal, release, lock, onFinalized }: Readonly<SessionFinalizeOptions>) {
  const finalizeRecord = useFinalizeRecord();
  const showError = useMutationErrorToast();
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function showNotesError(message: string) {
    form.setError("notes", { message }, { shouldFocus: true });
  }

  function request() {
    const notes = finalizeRecordSchema.shape.notes.safeParse(form.getValues("notes"));
    if (!notes.success) {
      showNotesError(notes.error.issues[0].message);
      return;
    }

    form.clearErrors("notes");
    setError(null);
    setConfirming(true);
  }

  function fail(failure: unknown) {
    const notesMessage = failure instanceof FieldSaveError ? failure.fields.notes : undefined;
    if (notesMessage) {
      release();
      setConfirming(false);
      showNotesError(notesMessage);
      return;
    }

    if (errorCode(failure) === "RESOURCE_CONFLICT") {
      lock();
      setConfirming(false);
      return;
    }

    if (accessDenialCode(errorCode(failure)) && failure instanceof Error) {
      release();
      setConfirming(false);
      showError(failure);
      return;
    }

    release();
    setError(finalizeFailureMessage(failure));
  }

  async function confirm() {
    setError(null);
    setPending(true);

    const sealed = await seal();
    if (sealed.status !== "sealed") {
      release();
      setPending(false);
      if (sealed.status === "locked") setConfirming(false);
      else setError(SAVE_FAILED_MESSAGE);
      return;
    }

    try {
      const record = await finalizeRecord.mutateAsync(sealed.recordId);
      lock();
      setConfirming(false);
      onFinalized(record);
    } catch (error_) {
      fail(error_);
    } finally {
      setPending(false);
    }
  }

  function changeConfirming(open: boolean) {
    if (!pending) setConfirming(open);
  }

  return { confirming, pending, error, request, confirm, changeConfirming };
}
