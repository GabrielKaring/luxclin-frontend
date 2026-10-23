"use client";

import { useState } from "react";
import { ImageOff, UserX } from "lucide-react";
import {
  Button,
  LuxCardGridSkeleton,
  LuxEmptyState,
  LuxLoadFailed,
  LuxRetryButton,
} from "@/shared/ui";
import { calendarDate } from "@/shared/lib/datetime";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import { useCan } from "@/shared/providers/permissions-provider";
import { formatDate } from "@/shared/lib/utils";
import type { TimelineEntry } from "@/shared/types/medicalRecord";
import { usePatientTimeline } from "../hooks/useMedicalRecords";
import { PatientNotFoundError } from "../lib/errors";
import { latestPhotoSession } from "../lib/latestPhotoSession";
import { LatestPhotosHighlight } from "./LatestPhotosHighlight";
import { PhotoGalleryDialog } from "./PhotoGalleryDialog";
import { PhotoSession } from "./PhotoSession";
import { SessionPhotosDrawer } from "./SessionPhotosDrawer";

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
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const timeZone = useClinicTimezone();
  const canAddPhotos = useCan("medical-records.create");

  if (isLoading) {
    return <LuxCardGridSkeleton label="Carregando as fotos dos atendimentos" rows={2} />;
  }

  const entries = data?.entries ?? [];
  const sessions = entries.filter(
    (entry) => (entry.photos ?? []).length > 0 || (canAddPhotos && entry.can_add_photos === true),
  );
  const uploading = entries.find((entry) => entry.id === uploadingId);
  const latest = latestPhotoSession(entries);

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
        message="As fotos entram pela sessão do atendimento. Sessões com prontuário finalizado não aceitam fotos novas."
      />
    );
  }

  let loadMoreLabel = "Buscar em atendimentos anteriores";
  if (isFetchingNextPage) loadMoreLabel = "Buscando…";
  else if (isError) loadMoreLabel = "Tentar novamente";

  return (
    <div className="flex flex-col gap-5">
      {latest && <LatestPhotosHighlight entry={latest} timeZone={timeZone} />}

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
            onAddPhotos={
              canAddPhotos && session.can_add_photos ? () => setUploadingId(session.id) : undefined
            }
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

      {uploading && (
        <SessionPhotosDrawer
          entry={uploading}
          subtitle={`Atendimento de ${formatDate(calendarDate(uploading.date, timeZone))}`}
          onClose={() => setUploadingId(null)}
        />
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
