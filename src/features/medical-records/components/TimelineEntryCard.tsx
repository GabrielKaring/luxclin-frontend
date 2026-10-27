"use client";

import { useState } from "react";
import { CARD_FRAME, Checkbox, LuxAvatar, LuxBadge } from "@/shared/ui";
import { cn, formatDate } from "@/shared/lib/utils";
import { calendarDate } from "@/shared/lib/datetime";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import type { TimelineEntry } from "@/shared/types/medicalRecord";
import { PhotoGalleryDialog } from "./PhotoGalleryDialog";
import { RecordNotesText, TimelineEntryDetails } from "./TimelineEntryDetails";
import { TimelinePhotoStrip } from "./TimelinePhotoStrip";
import { TimelineTagList } from "./TimelineTagList";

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
        selected && "bg-blush ring-1 ring-brand"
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

      <div className="mt-3">
        {detailsExpanded ? (
          <TimelineEntryDetails notes={entry.notes} addenda={addenda} />
        ) : (
          <RecordNotesText text={summary} />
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
              className="text-caption font-medium text-action hover:underline"
            >
              {detailsExpanded ? "ver menos" : "ver detalhes"}
            </button>
          </div>
        )}
      </div>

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
    </article>
  );
}
