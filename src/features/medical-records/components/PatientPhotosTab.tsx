"use client";

import { useState } from "react";
import { ImageOff, UserX } from "lucide-react";
import {
  Button,
  LuxCardGridSkeleton,
  LuxEmptyState,
  LuxLoadFailed,
  LuxRetryButton,
  LuxSignedImage,
} from "@/shared/ui";
import { calendarDate } from "@/shared/lib/datetime";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import { formatDate } from "@/shared/lib/utils";
import type { RecordPhoto, TimelineEntry } from "@/shared/types/medicalRecord";
import { usePatientTimeline } from "../hooks/useMedicalRecords";
import { PatientNotFoundError } from "../lib/errors";
import { PHOTO_TYPE_LABELS, PHOTO_TYPES, photoAltTexts } from "../lib/photoLabels";
import { PhotoGalleryDialog } from "./PhotoGalleryDialog";

export function PatientPhotosTab({ patientId }: Readonly<{ patientId: string }>) {
  const {
    data,
    isLoading,
    isError,
    error,
    isFetching,
    refetch,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = usePatientTimeline(patientId);
  const [gallery, setGallery] = useState<TimelineEntry | null>(null);
  const timeZone = useClinicTimezone();

  if (isLoading) {
    return <LuxCardGridSkeleton label="Carregando as fotos dos atendimentos" rows={2} />;
  }

  const entries = data?.entries ?? [];
  const sessions = entries.filter((entry) => (entry.photos ?? []).length > 0);

  if (entries.length === 0 && error instanceof PatientNotFoundError) {
    return (
      <LuxEmptyState
        icon={<UserX className="size-6" />}
        title="Paciente não encontrado"
        message="Ele pode não existir nesta clínica ou não estar entre os pacientes que você já atendeu."
      />
    );
  }

  if (entries.length === 0 && isError) {
    return (
      <LuxLoadFailed
        title="Não foi possível carregar as fotos"
        message="A linha do tempo não respondeu. Verifique a conexão e tente de novo."
        action={<LuxRetryButton size="sm" isFetching={isFetching} onRetry={refetch} />}
      />
    );
  }

  if (sessions.length === 0 && !hasNextPage) {
    return (
      <LuxEmptyState
        icon={<ImageOff className="size-6" />}
        title="Nenhuma foto registrada ainda"
        message="As fotos de antes e depois aparecem aqui assim que forem anexadas a um atendimento."
      />
    );
  }

  let loadMoreLabel = "Buscar em atendimentos anteriores";
  if (isFetchingNextPage) loadMoreLabel = "Buscando…";
  else if (isError) loadMoreLabel = "Tentar novamente";

  return (
    <div className="flex flex-col gap-5">
      {sessions.length === 0 ? (
        <p className="text-body-sm text-neutral-600">
          Nenhuma foto nos atendimentos carregados até aqui.
        </p>
      ) : (
        sessions.map((session) => (
          <PhotoSession
            key={session.id}
            entry={session}
            timeZone={timeZone}
            onOpen={() => setGallery(session)}
          />
        ))
      )}

      {hasNextPage && (
        <div className="flex flex-col items-center gap-2">
          {isError && (
            <span className="text-body-sm text-danger-fg">
              Não foi possível carregar mais atendimentos.
            </span>
          )}
          <Button
            variant="outline"
            size="sm"
            disabled={isFetchingNextPage}
            onClick={() => fetchNextPage()}
          >
            {loadMoreLabel}
          </Button>
        </div>
      )}

      {gallery && (
        <PhotoGalleryDialog
          open
          onOpenChange={(open) => !open && setGallery(null)}
          title={gallery.procedure_name ?? "Atendimento"}
          description={`Fotos do atendimento de ${formatDate(calendarDate(gallery.date, timeZone))}`}
          photos={gallery.photos ?? []}
        />
      )}
    </div>
  );
}

function PhotoSession({
  entry,
  timeZone,
  onOpen,
}: Readonly<{ entry: TimelineEntry; timeZone?: string; onOpen: () => void }>) {
  const photos = entry.photos ?? [];
  const altTexts = photoAltTexts(photos);

  return (
    <section className="flex flex-col gap-2">
      <header className="flex flex-wrap items-baseline gap-x-2">
        <h3 className="text-body-sm font-medium text-neutral-800">
          {entry.procedure_name ?? "Atendimento"}
        </h3>
        <span className="text-caption">{formatDate(calendarDate(entry.date, timeZone))}</span>
      </header>

      <div className="flex flex-wrap gap-4">
        {PHOTO_TYPES.map((type) => (
          <PhotoGroup
            key={type}
            label={PHOTO_TYPE_LABELS[type]}
            photos={photos.filter((photo) => photo.type === type)}
            altTexts={altTexts}
            onOpen={onOpen}
          />
        ))}
      </div>
    </section>
  );
}

function PhotoGroup({
  label,
  photos,
  altTexts,
  onOpen,
}: Readonly<{
  label: string;
  photos: RecordPhoto[];
  altTexts: Record<string, string>;
  onOpen: () => void;
}>) {
  if (photos.length === 0) return null;

  return (
    <div className="flex flex-col gap-1.5">
      <h4 className="text-caption font-medium">{label}</h4>
      <div className="flex flex-wrap gap-2">
        {photos.map((photo) => (
          <LuxSignedImage
            key={photo.id}
            src={photo.thumbnail_url}
            alt={altTexts[photo.id]}
            className="size-20"
            onClick={onOpen}
          />
        ))}
      </div>
    </div>
  );
}
