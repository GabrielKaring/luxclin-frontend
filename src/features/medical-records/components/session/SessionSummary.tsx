"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { decimalAmount } from "@/shared/lib/decimal-amount";
import { cn, formatCurrency } from "@/shared/lib/utils";
import type { Appointment } from "@/shared/types/appointment";
import type { FinalizedRecord } from "@/shared/types/medicalRecord";
import { Button, CARD_FRAME } from "@/shared/ui";
import { PhotoGalleryDialog } from "../PhotoGalleryDialog";
import { TimelinePhotoStrip } from "../TimelinePhotoStrip";

function FinalizedCheck() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth={3}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-16 text-success-fg"
    >
      <circle cx="24" cy="24" r="21" pathLength={1} className="lux-draw" />
      <path d="M15 24.5l6 6 12-13" pathLength={1} className="lux-draw lux-draw-late" />
    </svg>
  );
}

function commissionLead(raw: string | null): string {
  const amount = decimalAmount(raw);

  if (amount === null) return "Comissão lançada para";

  return `Comissão de ${formatCurrency(amount)} lançada para`;
}

interface SessionSummaryProps {
  appointment: Appointment;
  record: FinalizedRecord;
  nextHref: string;
}

export function SessionSummary({ appointment, record, nextHref }: Readonly<SessionSummaryProps>) {
  const headingId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const procedure = appointment.procedure_name || "Atendimento";
  const photos = record.photos ?? [];
  const { commission } = record;

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <section
      aria-labelledby={headingId}
      className={cn(CARD_FRAME, "flex min-w-0 flex-col items-center gap-4 px-5 py-8 text-center sm:px-8")}
    >
      <FinalizedCheck />

      <div className="min-w-0">
        <h1 id={headingId} ref={headingRef} tabIndex={-1} className="text-h1 focus:outline-none">
          Atendimento finalizado
        </h1>
        <p className="mt-1 text-body break-words text-neutral-600">{procedure}</p>
      </div>

      <TimelinePhotoStrip photos={photos} onOpen={() => setGalleryOpen(true)} />

      {commission && (
        <p className="text-body-sm break-words text-neutral-800">
          {commissionLead(commission.amount)}{" "}
          <span className="font-medium">{commission.professional.name}</span>
        </p>
      )}

      <Button asChild size="lg" className="w-full sm:w-auto">
        <Link href={nextHref}>
          Próxima paciente
          <ArrowRight aria-hidden />
        </Link>
      </Button>

      {photos.length > 0 && (
        <PhotoGalleryDialog
          open={galleryOpen}
          onOpenChange={setGalleryOpen}
          title={procedure}
          description="Fotos do atendimento finalizado"
          photos={photos}
        />
      )}
    </section>
  );
}
