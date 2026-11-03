"use client";

import { useEffect, useRef, useState } from "react";
import type { TimelineEntry } from "@/shared/types/medicalRecord";
import {
  RecordDraftSaver,
  type DraftSnapshot,
  type DraftTransport,
} from "../lib/recordDraftSaver";
import { saveRecordSchema, type SaveRecordSchema } from "../schemas";
import { useCreateRecord, useSaveRecordDraft, type RecordPayload } from "./useMedicalRecords";

interface RecordAutosaveOptions {
  patientId: string;
  appointmentId: string;
  record: TimelineEntry | null;
  reload: () => Promise<TimelineEntry | null>;
}

function toPayload(values: SaveRecordSchema): RecordPayload {
  const parsed = saveRecordSchema.parse(values);

  return {
    notes: parsed.notes === "" ? null : parsed.notes,
    skin_observations: parsed.skin_observations,
    applied_products: parsed.applied_products,
  };
}

export function useRecordAutosave({ patientId, appointmentId, record, reload }: Readonly<RecordAutosaveOptions>) {
  const createRecord = useCreateRecord(appointmentId);
  const saveDraft = useSaveRecordDraft(patientId, appointmentId);

  const latest: DraftTransport<SaveRecordSchema> = {
    create: async () => (await createRecord.mutateAsync()).id,
    update: async (recordId, values) => {
      await saveDraft.mutateAsync({ recordId, data: toPayload(values) });
    },
    reload,
  };
  const transport = useRef(latest);
  useEffect(() => {
    transport.current = latest;
  });

  const initialRecordId = record?.id ?? null;
  const [snapshot, setSnapshot] = useState<DraftSnapshot>({
    status: "idle",
    savedAt: null,
    recordId: initialRecordId,
    unsaved: false,
    error: null,
  });

  const [saver] = useState(
    () =>
      new RecordDraftSaver<SaveRecordSchema>(
        {
          create: () => transport.current.create(),
          update: (recordId, values) => transport.current.update(recordId, values),
          reload: () => transport.current.reload(),
        },
        initialRecordId,
        setSnapshot,
      ),
  );

  useEffect(() => {
    saver.activate();
    return () => saver.dispose();
  }, [saver]);

  useEffect(() => {
    if (initialRecordId) saver.adopt(initialRecordId);
  }, [saver, initialRecordId]);

  const finalized = record?.status === "finalized";
  useEffect(() => {
    if (finalized) saver.markFinalized();
  }, [saver, finalized]);

  return {
    ...snapshot,
    change: saver.change,
    flush: saver.flush,
    ensureRecord: saver.ensureRecord,
    seal: saver.seal,
    release: saver.release,
    lock: () => saver.markFinalized(),
  };
}
