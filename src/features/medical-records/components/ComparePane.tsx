"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  Button,
  LuxAvatar,
  LuxPhotoLightbox,
  LuxSignedImage,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/shared/ui";
import type { ComparisonSession, PhotoType, RecordPhoto } from "@/shared/types/medicalRecord";
import { formatDate } from "@/shared/lib/utils";
import { calendarDate } from "@/shared/lib/datetime";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import { PHOTO_TYPE_LABELS, PHOTO_TYPES } from "../lib/photoLabels";

const STEP_BY_KEY: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 };

const INK_FOCUS =
  "focus-visible:ring-2 focus-visible:ring-ink-text focus-visible:ring-offset-2 focus-visible:ring-offset-ink-soft";

const INK_TRIGGER =
  "text-ink-muted hover:text-ink-text data-[state=active]:bg-ink-text data-[state=active]:text-ink data-[state=active]:shadow-none focus-visible:ring-ink-text focus-visible:ring-offset-ink";

const STEP_BUTTON = `text-ink-text hover:bg-ink-line hover:text-ink-text aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:hover:bg-transparent ${INK_FOCUS}`;

export function ComparePane({ session }: Readonly<{ session: ComparisonSession }>) {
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
      className="flex min-h-0 flex-col gap-3 rounded-card bg-ink-soft p-4 text-ink-text"
    >
      <header className="flex flex-col gap-2">
        <div>
          <p className="text-body-sm font-medium text-ink-text">{procedure}</p>
          <p className="text-xs text-ink-muted">{formattedDate}</p>
        </div>
        {session.professional_name && (
          <div className="flex items-center gap-2">
            <LuxAvatar name={session.professional_name} size="sm" />
            <span className="text-body-sm font-medium text-ink-text">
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
        <TabsList aria-label={`Momento da sessão de ${formattedDate}`} className="self-start bg-ink">
          {PHOTO_TYPES.map((type) => (
            <TabsTrigger key={type} value={type} className={INK_TRIGGER}>
              {PHOTO_TYPE_LABELS[type]}
            </TabsTrigger>
          ))}
        </TabsList>

        {PHOTO_TYPES.map((type) => (
          <TabsContent
            key={type}
            value={type}
            className="flex min-h-0 flex-1 flex-col focus-visible:ring-ink-text focus-visible:ring-offset-ink-soft"
          >
            <PhotoViewer photos={photos[type]} type={type} sessionDate={formattedDate} />
          </TabsContent>
        ))}
      </Tabs>
    </section>
  );
}

function PhotoViewer({
  photos,
  type,
  sessionDate,
}: Readonly<{ photos: RecordPhoto[]; type: PhotoType; sessionDate: string }>) {
  const viewerRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const last = photos.length - 1;

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      const step = STEP_BY_KEY[event.key];
      if (!step || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

      event.preventDefault();
      setPosition((current) => Math.min(last, Math.max(0, current + step)));
    };

    viewer.addEventListener("keydown", handleKeyDown);
    return () => viewer.removeEventListener("keydown", handleKeyDown);
  }, [last]);

  if (photos.length === 0) {
    return (
      <div className="flex min-h-48 flex-1 items-center justify-center rounded-lg bg-ink p-3 text-center">
        <span className="text-xs text-ink-muted">Sem foto registrada neste momento</span>
      </div>
    );
  }

  const current = Math.min(position, last);
  const photo = photos[current];
  const label = PHOTO_TYPE_LABELS[type].toLowerCase();
  const alt = `Foto ${label} ${current + 1} da sessão de ${sessionDate}`;
  const goTo = (next: number) => setPosition(Math.min(last, Math.max(0, next)));

  return (
    <div ref={viewerRef} className="flex min-h-0 flex-1 flex-col gap-2">
      <figure className="relative aspect-3/4 min-h-0 overflow-hidden rounded-lg bg-ink md:aspect-auto md:flex-1">
        <LuxSignedImage
          src={photo.url}
          alt={alt}
          label={`Ampliar ${alt.toLowerCase()}`}
          className="size-full rounded-lg focus-visible:ring-0 focus-visible:ring-offset-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid focus-visible:outline-ink-text"
          imageClassName="object-contain"
          onClick={() => setZoomed(true)}
        />
        <figcaption className="pointer-events-none absolute bottom-2 left-2 rounded-pill bg-ink px-2.5 py-1 text-xs font-medium text-ink-text">
          {sessionDate}
        </figcaption>
      </figure>

      {photos.length > 1 && (
        <div className="flex items-center justify-between gap-2">
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Foto anterior, ${label}`}
            aria-disabled={current === 0}
            className={STEP_BUTTON}
            onClick={() => goTo(current - 1)}
          >
            <ChevronLeft />
          </Button>
          <p aria-live="polite" className="lux-num text-xs text-ink-muted">
            Foto {current + 1} de {photos.length}
          </p>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Próxima foto, ${label}`}
            aria-disabled={current === last}
            className={STEP_BUTTON}
            onClick={() => goTo(current + 1)}
          >
            <ChevronRight />
          </Button>
        </div>
      )}

      {zoomed && (
        <LuxPhotoLightbox
          open
          onOpenChange={(next) => !next && setZoomed(false)}
          src={photo.url}
          photoId={photo.id}
          alt={alt}
        />
      )}
    </div>
  );
}
