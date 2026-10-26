"use client";

import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Lock } from "lucide-react";
import { useCan } from "@/shared/providers/permissions-provider";
import type { Appointment } from "@/shared/types/appointment";
import type { PhotoType, TimelineEntry } from "@/shared/types/medicalRecord";
import { useLeaveWarning } from "../../hooks/useLeaveWarning";
import { useClinicProductVocabulary } from "../../hooks/useMedicalRecords";
import { useRecordAutosave } from "../../hooks/useRecordAutosave";
import { saveRecordSchema, type SaveRecordSchema } from "../../schemas";
import { PhotoUploader } from "../PhotoUploader";
import { RecordFields } from "../RecordFields";
import { RecordSaveStatus } from "./RecordSaveStatus";
import { SessionSection } from "./SessionSection";

interface SessionRecordEditorProps {
  appointment: Appointment;
  record: TimelineEntry | null;
  reload: () => Promise<TimelineEntry | null>;
}

function recordValues(record: TimelineEntry | null): SaveRecordSchema {
  return {
    notes: record?.notes ?? "",
    skin_observations: record?.skin_observations ?? [],
    applied_products: record?.applied_products ?? [],
  };
}

interface SessionPhotosProps {
  title: string;
  type: PhotoType;
  appointmentId: string;
  record: TimelineEntry | null;
  recordId: string | null;
  ensureRecord: () => Promise<string>;
  disabled: boolean;
}

function SessionPhotos({
  title,
  type,
  appointmentId,
  record,
  recordId,
  ensureRecord,
  disabled,
}: Readonly<SessionPhotosProps>) {
  const photos = useMemo(
    () => (record?.photos ?? []).filter((photo) => photo.type === type),
    [record, type],
  );

  return (
    <SessionSection title={title}>
      <PhotoUploader
        appointmentId={appointmentId}
        recordId={recordId}
        resolveRecordId={ensureRecord}
        type={type}
        disabled={disabled}
        savedPhotos={photos}
        showLabel={false}
        photoSize="column"
      />
    </SessionSection>
  );
}

export function SessionRecordEditor({ appointment, record, reload }: Readonly<SessionRecordEditorProps>) {
  const canCreate = useCan("medical-records.create");
  const canUpdate = useCan("medical-records.update");
  const autosave = useRecordAutosave({
    patientId: appointment.patient_id,
    appointmentId: appointment.id,
    record,
    reload,
  });
  const { change, flush } = autosave;

  const finalized = autosave.status === "locked" || record?.status === "finalized";
  const writable = appointment.status === "in_progress" && !finalized;
  const editable = writable && canUpdate && (Boolean(autosave.recordId) || canCreate);
  const photosDisabled = !writable || !canCreate;

  const { data: clinicProducts } = useClinicProductVocabulary(editable);

  const form = useForm<SaveRecordSchema>({
    resolver: zodResolver(saveRecordSchema),
    mode: "onChange",
    defaultValues: recordValues(record),
  });

  useEffect(() => {
    const subscription = form.watch(() => change(form.getValues()));
    return () => subscription.unsubscribe();
  }, [form, change]);

  useLeaveWarning(autosave.unsaved);

  const photoProps = {
    appointmentId: appointment.id,
    record,
    recordId: autosave.recordId,
    ensureRecord: autosave.ensureRecord,
    disabled: photosDisabled,
  };

  return (
    <>
      <SessionPhotos title="Fotos de antes" type="before" {...photoProps} />

      <SessionSection
        title="Registro do atendimento"
        action={<RecordSaveStatus status={autosave.status} savedAt={autosave.savedAt} onRetry={flush} />}
      >
        {finalized && (
          <div role="status" className="mb-4 flex items-center gap-2 rounded-md border border-neutral-200 bg-neutral-50 px-3 py-2">
            <Lock aria-hidden className="size-4 shrink-0 text-neutral-600" />
            <span className="text-body-sm text-neutral-800">
              Este registro já foi finalizado e ficou somente leitura.
            </span>
          </div>
        )}
        <div className="flex flex-col gap-4" onBlur={flush}>
          <RecordFields form={form} disabled={!editable} suggestedProducts={clinicProducts} />
        </div>
      </SessionSection>

      <SessionPhotos title="Fotos de depois" type="after" {...photoProps} />
    </>
  );
}
