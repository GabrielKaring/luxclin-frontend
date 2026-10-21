"use client";

import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  LuxAvatar,
  LuxLinesSkeleton,
  LuxLoadFailed,
  LuxPhotoLightbox,
  LuxRetryButton,
  LuxSignedImage,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/shared/ui";
import type {
  ComparisonSession,
  PhotoType,
  RecordPhoto,
} from "@/shared/types/medicalRecord";
import { formatDate } from "@/shared/lib/utils";
import { calendarDate } from "@/shared/lib/datetime";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import { useCompareSessions } from "../hooks/useMedicalRecords";
import { SessionNotFoundError } from "../lib/errors";
import { PHOTO_TYPE_LABELS, PHOTO_TYPES } from "../lib/photoLabels";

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
        className="grid h-[92dvh] w-[96vw] max-w-none grid-rows-[auto_minmax(0,1fr)] overflow-hidden">
        <DialogHeader>
          <DialogTitle>Comparar evolução</DialogTitle>
          <DialogDescription>
            Fotos de antes e depois das duas sessões selecionadas.
          </DialogDescription>
        </DialogHeader>

        {isLoading && <LuxLinesSkeleton label="Carregando a comparação" rows={3} />}

        {isError && !data && (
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
        )}

        {data && (
          <div className="flex min-h-0 flex-col gap-3">
            {isError && (
              <p className="flex items-center gap-2 rounded-lg bg-warning-bg p-2 text-caption text-warning-fg">
                <AlertTriangle className="size-4 shrink-0" />
                Não foi possível atualizar a comparação. As fotos podem expirar em breve.
              </p>
            )}
            <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-2 gap-4 md:grid-cols-2 md:grid-rows-none">
              <ComparePane session={data.session_a} />
              <ComparePane session={data.session_b} />
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ComparePane({ session }: Readonly<{ session: ComparisonSession }>) {
  const [moment, setMoment] = useState<PhotoType>("before");

  const timeZone = useClinicTimezone();
  const formattedDate = formatDate(calendarDate(session.date, timeZone));
  const procedure = session.procedure_name ?? "Atendimento";
  const photos: Record<PhotoType, RecordPhoto[]> = {
    before: session.before_photos,
    after: session.after_photos,
  };

  return (
    <section
      aria-label={`${procedure} em ${formattedDate}`}
      className="flex min-h-0 flex-col gap-3 rounded-lg border border-neutral-200 p-4"
    >
      <header className="flex flex-col gap-2">
        <div>
          <p className="text-body-sm font-medium text-neutral-800">{procedure}</p>
          <p className="text-caption">{formattedDate}</p>
        </div>
        {session.professional_name && (
          <div className="flex items-center gap-2">
            <LuxAvatar name={session.professional_name} size="sm" />
            <span className="text-body-sm font-medium text-neutral-800">
              {session.professional_name}
            </span>
          </div>
        )}
      </header>

      <Tabs
        value={moment}
        onValueChange={(value) => setMoment(value as PhotoType)}
        variant="pill"
        className="flex min-h-0 flex-1 flex-col gap-3"
      >
        <TabsList aria-label={`Momento da sessão de ${formattedDate}`} className="self-start">
          {PHOTO_TYPES.map((type) => (
            <TabsTrigger key={type} value={type}>
              {PHOTO_TYPE_LABELS[type]}
            </TabsTrigger>
          ))}
        </TabsList>

        {PHOTO_TYPES.map((type) => (
          <TabsContent key={type} value={type} className="min-h-0 flex-1 overflow-y-auto">
            <PhotoGrid photos={photos[type]} type={type} sessionDate={formattedDate} />
          </TabsContent>
        ))}
      </Tabs>
    </section>
  );
}

function PhotoGrid({
  photos,
  type,
  sessionDate,
}: Readonly<{ photos: RecordPhoto[]; type: PhotoType; sessionDate: string }>) {
  const [zoomedId, setZoomedId] = useState<string | null>(null);

  if (photos.length === 0) {
    return (
      <div className="flex h-full items-center justify-center rounded-lg bg-neutral-100">
        <span className="text-caption">Sem foto registrada neste momento</span>
      </div>
    );
  }

  const label = PHOTO_TYPE_LABELS[type].toLowerCase();
  const altFor = (index: number) => `Foto ${label} ${index + 1} da sessão de ${sessionDate}`;
  const zoomedIndex = photos.findIndex((photo) => photo.id === zoomedId);
  const zoomedPhoto = zoomedIndex === -1 ? null : photos[zoomedIndex];

  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        {photos.map((photo, index) => (
          <LuxSignedImage
            key={photo.id}
            src={photo.url}
            alt={altFor(index)}
            className="aspect-square w-full rounded-lg"
            onClick={() => setZoomedId(photo.id)}
          />
        ))}
      </div>

      {zoomedPhoto && (
        <LuxPhotoLightbox
          open
          onOpenChange={(next) => !next && setZoomedId(null)}
          src={zoomedPhoto.url}
          photoId={zoomedPhoto.id}
          alt={altFor(zoomedIndex)}
        />
      )}
    </>
  );
}
