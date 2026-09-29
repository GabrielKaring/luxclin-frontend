import { calendarDate } from "@/shared/lib/datetime";
import type { LuxBadgeVariant } from "@/shared/ui";
import type { Professional } from "@/shared/types/professional";

export interface ProfessionalStatus {
  label: string;
  variant: LuxBadgeVariant;
}

const LAST_INSTANT_OFFSET_MS = 1;

function lastDayOf(endsAt: string, timeZone?: string): string {
  const lastInstant = new Date(endsAt).getTime() - LAST_INSTANT_OFFSET_MS;
  const [, month, day] = calendarDate(lastInstant, timeZone).split("-");

  return `${day}/${month}`;
}

export function professionalStatus(
  professional: Professional,
  timeZone?: string,
): ProfessionalStatus {
  if (!professional.is_active) return { label: "Inativo", variant: "neutral" };

  if (professional.current_absence) {
    return {
      label: `Em ausência até ${lastDayOf(professional.current_absence.ends_at, timeZone)}`,
      variant: "warning",
    };
  }

  if (professional.pending_activation) return { label: "Convite pendente", variant: "warning" };

  return { label: "Ativo", variant: "success" };
}

export function roleLine(professional: Professional): string | null {
  const parts = [professional.job_title, professional.council_registration].filter(
    (part): part is string => Boolean(part?.trim()),
  );

  return parts.length > 0 ? parts.join(" · ") : null;
}
