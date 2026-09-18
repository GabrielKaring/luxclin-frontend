"use client";

import { useState } from "react";
import { ImageOff } from "lucide-react";
import { CARD_FRAME, Checkbox, LuxAvatar, LuxBadge, LuxSignedImage } from "@/shared/ui";
import { cn, formatDate } from "@/shared/lib/utils";
import { calendarDate } from "@/shared/lib/datetime";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import type { TimelineEntry } from "@/shared/types/medicalRecord";
import { photoAltTexts } from "../lib/photoLabels";
import { PhotoGalleryDialog } from "./PhotoGalleryDialog";
import { TimelineEntryDetails } from "./TimelineEntryDetails";
import { TimelineTagList } from "./TimelineTagList";

const VISIBLE_THUMBNAILS = 4;
const VISIBLE_PRODUCTS = 6;

interface TimelineEntryCardProps {
  entry: TimelineEntry;
  selected: boolean;
  selectionDisabled: boolean;
  onSelectedChange: (selected: boolean) => void;
}

export function TimelineEntryCard({
  entry,
  selected,
  selectionDisabled,
  onSelectedChange,
}: Readonly<TimelineEntryCardProps>) {
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [detailsExpanded, setDetailsExpanded] = useState(false);

  const timeZone = useClinicTimezone();
  const formattedDate = formatDate(calendarDate(entry.date, timeZone));
  const procedure = entry.procedure_name ?? "Atendimento";
  const photos = entry.photos ?? [];
  const thumbnails = photos.slice(0, VISIBLE_THUMBNAILS);
  const hiddenCount = photos.length - thumbnails.length;
  const altTexts = photoAltTexts(photos);

  const summary = entry.notes_summary ?? entry.notes;
  const hasLongerNotes = Boolean(entry.notes) && entry.notes !== summary;
  const hasHiddenProducts = (entry.applied_products ?? []).length > VISIBLE_PRODUCTS;
  const addenda = entry.addenda ?? [];
  const canExpand = hasLongerNotes || hasHiddenProducts || addenda.length > 0;

  return (
    <article
      className={cn(
        CARD_FRAME,
        "p-4",
        selected && "border-primary-600 bg-primary-50/40 dark:bg-primary-900/20"
      )}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-2">
          <div className="flex items-start gap-2">
            <Checkbox
              checked={selected}
              disabled={selectionDisabled && !selected}
              onCheckedChange={(checked) => onSelectedChange(checked === true)}
              aria-label={`Selecionar sessão de ${formattedDate} para comparar`}
              className="mt-0.5"
            />
            <div>
              <p className="text-body-sm font-medium text-neutral-800">{procedure}</p>
              <p className="text-caption">{formattedDate}</p>
            </div>
          </div>
          {entry.professional_name && (
            <div className="flex items-center gap-2 pl-6">
              <LuxAvatar name={entry.professional_name} size="sm" />
              <span className="text-body-sm font-medium text-neutral-800">
                {entry.professional_name}
              </span>
            </div>
          )}
        </div>
        <LuxBadge variant={entry.status === "finalized" ? "success" : "warning"}>
          {entry.status === "finalized" ? "Finalizado" : "Rascunho"}
        </LuxBadge>
      </header>

      <TimelineTagList
        label="Produtos aplicados"
        items={entry.applied_products}
        variant="primary"
        limit={detailsExpanded ? undefined : VISIBLE_PRODUCTS}
      />
      <TimelineTagList
        label="Observações de pele"
        items={entry.skin_observations}
        variant="neutral"
      />

      {(summary || canExpand) && (
        <div className="mt-3">
          {detailsExpanded ? (
            <TimelineEntryDetails notes={entry.notes} addenda={addenda} />
          ) : (
            summary && (
              <p className="text-body-sm leading-relaxed text-neutral-800">{summary}</p>
            )
          )}
          {canExpand && (
            <div className="mt-1 flex items-center gap-2">
              {addenda.length > 0 && (
                <LuxBadge variant="info">
                  {addenda.length} {addenda.length === 1 ? "adendo" : "adendos"}
                </LuxBadge>
              )}
              <button
                type="button"
                aria-expanded={detailsExpanded}
                onClick={() => setDetailsExpanded((expanded) => !expanded)}
                className="text-caption font-medium text-primary-600 hover:underline"
              >
                {detailsExpanded ? "ver menos" : "ver detalhes"}
              </button>
            </div>
          )}
        </div>
      )}

      {photos.length > 0 ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {thumbnails.map((photo) => (
            <LuxSignedImage
              key={photo.id}
              src={photo.thumbnail_url}
              alt={altTexts[photo.id]}
              className="size-14"
              onClick={() => setGalleryOpen(true)}
            />
          ))}
          {hiddenCount > 0 && (
            <button
              type="button"
              onClick={() => setGalleryOpen(true)}
              className="size-14 rounded-md bg-neutral-100 text-caption font-medium hover:bg-neutral-200"
            >
              + {hiddenCount} foto{hiddenCount > 1 ? "s" : ""}
            </button>
          )}
        </div>
      ) : (
        <p className="mt-3 flex items-center gap-1 text-caption">
          <ImageOff className="size-3.5" /> Sem fotos
        </p>
      )}

      {photos.length > 0 && (
        <PhotoGalleryDialog
          open={galleryOpen}
          onOpenChange={setGalleryOpen}
          title={procedure}
          description={`Fotos do atendimento de ${formattedDate}`}
          photos={photos}
        />
      )}
    </article>
  );
}
