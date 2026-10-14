"use client";

import { LuxConflictBanner, Button } from "@/shared/ui";
import { formatTime } from "@/shared/lib/datetime";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";

interface ConflictSuggestionsProps {
  title: string;
  message: string;
  suggestions: string[];
  onDismiss: () => void;
  onSelect: (iso: string) => void;
}

export function ConflictSuggestions({
  title,
  message,
  suggestions,
  onDismiss,
  onSelect,
}: Readonly<ConflictSuggestionsProps>) {
  const timeZone = useClinicTimezone();

  return (
    <div className="flex flex-col gap-2">
      <LuxConflictBanner title={title} message={message} onDismiss={onDismiss} />
      {suggestions.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <p id="suggestions-label" className="text-caption text-neutral-600">
            Próximos horários livres:
          </p>
          <div className="flex flex-wrap gap-1.5" role="group" aria-labelledby="suggestions-label">
            {suggestions.map((iso) => (
              <Button
                key={iso}
                type="button"
                variant="outline"
                size="sm"
                aria-label={`Selecionar horário ${formatTime(iso, timeZone)}`}
                onClick={() => onSelect(iso)}
              >
                {formatTime(iso, timeZone)}
              </Button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
