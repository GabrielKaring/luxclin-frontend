"use client";

import { Button, LuxDrawer } from "@/shared/ui";
import type { TimelineEntry } from "@/shared/types/medicalRecord";
import { PhotoUploader } from "./PhotoUploader";

interface SessionPhotosDrawerProps {
  entry: TimelineEntry;
  subtitle: string;
  onClose: () => void;
}

export function SessionPhotosDrawer({ entry, subtitle, onClose }: Readonly<SessionPhotosDrawerProps>) {
  const photos = entry.photos ?? [];

  return (
    <LuxDrawer
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Fotos · ${entry.procedure_name ?? "Atendimento"}`}
      subtitle={subtitle}
      footer={
        <Button variant="ghost" onClick={onClose}>
          Fechar
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <PhotoUploader
          appointmentId={entry.appointment_id}
          recordId={entry.id}
          type="before"
          savedPhotos={photos.filter((photo) => photo.type === "before")}
        />
        <PhotoUploader
          appointmentId={entry.appointment_id}
          recordId={entry.id}
          type="after"
          savedPhotos={photos.filter((photo) => photo.type === "after")}
        />
      </div>
    </LuxDrawer>
  );
}
