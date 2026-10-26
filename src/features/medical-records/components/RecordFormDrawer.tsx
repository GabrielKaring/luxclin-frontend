"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Lock, Save } from "lucide-react";
import { useCan } from "@/shared/providers/permissions-provider";
import { Button, LuxDrawer } from "@/shared/ui";
import type { TimelineEntry } from "@/shared/types/medicalRecord";
import { medicalRecordSchema, type MedicalRecordSchema } from "../schemas";
import {
  useCreateRecord,
  useFinalizeRecord,
  useUpdateRecord,
} from "../hooks/useMedicalRecords";
import { PhotoUploader } from "./PhotoUploader";
import { RecordFields } from "./RecordFields";
import { AddendumSection } from "./AddendumSection";
import { ConfirmFinalizeDialog } from "./ConfirmFinalizeDialog";

interface RecordFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appointmentId: string;
  existingRecord?: TimelineEntry;
  suggestedProducts?: readonly string[];
}

export function RecordFormDrawer({
  open,
  onOpenChange,
  appointmentId,
  existingRecord,
  suggestedProducts = [],
}: Readonly<RecordFormDrawerProps>) {
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [hydratedId, setHydratedId] = useState<string | null>(null);
  const [pendingFinalize, setPendingFinalize] = useState<MedicalRecordSchema | null>(null);

  const canCreate = useCan("medical-records.create");
  const canUpdate = useCan("medical-records.update");

  const recordId = existingRecord?.id ?? createdId;
  const finalized = existingRecord?.status === "finalized";
  const editable = !finalized && (recordId ? canUpdate : canCreate);

  const createRecord = useCreateRecord(appointmentId);
  const updateRecord = useUpdateRecord(recordId ?? "");
  const finalizeRecord = useFinalizeRecord();

  const form = useForm<MedicalRecordSchema>({
    resolver: zodResolver(medicalRecordSchema),
    defaultValues: {
      notes: "",
      skin_observations: [],
      applied_products: [],
    },
  });

  useEffect(() => {
    if (!open) {
      setHydratedId(null);
      setPendingFinalize(null);
      return;
    }
    if (!existingRecord || existingRecord.id === hydratedId) return;

    form.reset({
      notes: existingRecord.notes ?? "",
      skin_observations: existingRecord.skin_observations ?? [],
      applied_products: existingRecord.applied_products ?? [],
    });
    setHydratedId(existingRecord.id);
  }, [open, existingRecord, hydratedId, form]);

  const savedPhotos = useMemo(() => {
    const photos = existingRecord?.photos ?? [];
    return {
      before: photos.filter((photo) => photo.type === "before"),
      after: photos.filter((photo) => photo.type === "after"),
    };
  }, [existingRecord]);

  const noPhotos = savedPhotos.before.length === 0 && savedPhotos.after.length === 0;

  const busy = createRecord.isPending || updateRecord.isPending || finalizeRecord.isPending;

  function onSave(data: MedicalRecordSchema) {
    if (recordId) {
      updateRecord.mutate({ data });
      return;
    }
    createRecord.mutate({ data }, {
      onSuccess: (created) => {
        setCreatedId(created.id);
        setHydratedId(created.id);
      },
    });
  }

  function onFinalize(data: MedicalRecordSchema) {
    if (!recordId) return;

    updateRecord.mutate(
      { data, silent: true },
      {
        onSuccess: () =>
          finalizeRecord.mutate(recordId, {
            onSuccess: () => {
              setPendingFinalize(null);
              onOpenChange(false);
            },
          }),
      }
    );
  }

  return (
    <LuxDrawer
      open={open}
      onOpenChange={onOpenChange}
      title="Prontuário da sessão"
      subtitle="Registre a evolução clínica do atendimento"
      footerGrid
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Fechar</Button>
          {editable && (
            <Button onClick={form.handleSubmit(onSave)} disabled={busy}>
              <Save className="size-4" />
              {recordId ? "Salvar alterações" : "Salvar prontuário"}
            </Button>
          )}
          {recordId && editable && canCreate && (
            <Button onClick={form.handleSubmit(setPendingFinalize)} disabled={busy}>
              <CheckCircle2 className="size-4" /> Finalizar
            </Button>
          )}
        </>
      }
    >
      {finalized && (
        <div className="flex items-center gap-2 rounded-md border border-neutral-200 bg-neutral-50 px-3 py-2">
          <Lock className="size-4 text-neutral-600" />
          <span className="text-caption">Prontuário finalizado — somente leitura.</span>
        </div>
      )}

      <RecordFields form={form} disabled={!editable} suggestedProducts={suggestedProducts} />

      {recordId && (
        <div className="flex flex-col gap-4 border-t border-neutral-100 pt-4">
          {noPhotos && (
            <p className="text-caption">Nenhuma foto registrada</p>
          )}
          <PhotoUploader
            appointmentId={appointmentId}
            recordId={recordId}
            type="before"
            disabled={finalized || !canCreate}
            savedPhotos={savedPhotos.before}
            showEmptyNotice={!noPhotos}
          />
          <PhotoUploader
            appointmentId={appointmentId}
            recordId={recordId}
            type="after"
            disabled={finalized || !canCreate}
            savedPhotos={savedPhotos.after}
            showEmptyNotice={!noPhotos}
          />
        </div>
      )}

      {finalized && recordId && (
        <AddendumSection recordId={recordId} addenda={existingRecord?.addenda ?? []} />
      )}

      {pendingFinalize && (
        <ConfirmFinalizeDialog
          pending={busy}
          onConfirm={() => onFinalize(pendingFinalize)}
          onClose={() => setPendingFinalize(null)}
        />
      )}
    </LuxDrawer>
  );
}
