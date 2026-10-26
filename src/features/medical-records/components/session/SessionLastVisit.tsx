"use client";

import { useState } from "react";
import { calendarDate } from "@/shared/lib/datetime";
import { formatDate } from "@/shared/lib/utils";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import type { TimelineEntry } from "@/shared/types/medicalRecord";
import { LuxLinesSkeleton, LuxLoadFailed, LuxRetryButton } from "@/shared/ui";
import { useLastSession } from "../../hooks/useLastSession";
import { PhotoGalleryDialog } from "../PhotoGalleryDialog";
import { RecordNotesText } from "../TimelineEntryDetails";
import { TimelinePhotoStrip } from "../TimelinePhotoStrip";
import { TimelineTagList } from "../TimelineTagList";
import { SessionSection } from "./SessionSection";

function VisitDetail({ label, value }: Readonly<{ label: string; value: string }>) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-neutral-600">{label}</dt>
      <dd className="text-body-sm font-medium break-words text-neutral-800">{value}</dd>
    </div>
  );
}

function LastVisitDetails({ entry }: Readonly<{ entry: TimelineEntry }>) {
  const [galleryOpen, setGalleryOpen] = useState(false);
  const timeZone = useClinicTimezone();
  const formattedDate = formatDate(calendarDate(entry.date, timeZone));
  const procedure = entry.procedure_name ?? "Atendimento";
  const photos = entry.photos ?? [];

  return (
    <>
      <dl className="grid gap-3 sm:grid-cols-3">
        <VisitDetail label="Data" value={formattedDate} />
        <VisitDetail label="Procedimento" value={procedure} />
        <VisitDetail label="Profissional" value={entry.professional_name ?? "Não informado"} />
      </dl>

      <div className="mt-3 break-words">
        <RecordNotesText text={entry.notes_summary ?? entry.notes} />
      </div>

      <TimelineTagList label="Produtos aplicados" items={entry.applied_products} variant="primary" />

      <TimelinePhotoStrip photos={photos} onOpen={() => setGalleryOpen(true)} />

      {photos.length > 0 && (
        <PhotoGalleryDialog
          open={galleryOpen}
          onOpenChange={setGalleryOpen}
          title={procedure}
          description={`Fotos do atendimento de ${formattedDate}`}
          photos={photos}
        />
      )}
    </>
  );
}

interface SessionLastVisitProps {
  patientId: string;
  appointmentId: string;
  scheduledAt: string;
}

function LastVisitContent({ patientId, appointmentId, scheduledAt }: Readonly<SessionLastVisitProps>) {
  const { data, isError, isFetching, refetch } = useLastSession(patientId, appointmentId, scheduledAt);

  if (data) return <LastVisitDetails entry={data} />;

  if (data === null) {
    return <p className="text-body-sm text-neutral-600">Primeira sessão desta paciente</p>;
  }

  if (isError) {
    return (
      <LuxLoadFailed
        title="Não foi possível carregar a última sessão"
        action={<LuxRetryButton size="lg" isFetching={isFetching} onRetry={() => void refetch()} />}
      />
    );
  }

  return <LuxLinesSkeleton label="Carregando a última sessão" />;
}

export function SessionLastVisit(props: Readonly<SessionLastVisitProps>) {
  return (
    <SessionSection title="Última sessão">
      <LastVisitContent {...props} />
    </SessionSection>
  );
}
