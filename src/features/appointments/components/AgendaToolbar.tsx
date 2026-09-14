"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
} from "@/shared/ui";
import { shiftCalendarDate, todayDate } from "@/shared/lib/datetime";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import { StatusLegend } from "./StatusLegend";

interface Professional {
  id: string;
  name: string;
}

interface AgendaToolbarProps {
  date: string;
  onDateChange: (date: string) => void;
  professionalId: string;
  onProfessionalChange: (id: string) => void;
  professionals: Professional[];
}

const ALL = "all";

export function AgendaToolbar({
  date,
  onDateChange,
  professionalId,
  onProfessionalChange,
  professionals,
}: Readonly<AgendaToolbarProps>) {
  const timeZone = useClinicTimezone();

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="icon"
          aria-label="Dia anterior"
          onClick={() => onDateChange(shiftCalendarDate(date, -1))}
        >
          <ChevronLeft />
        </Button>
        <Button
          variant="outline"
          size="icon"
          aria-label="Próximo dia"
          onClick={() => onDateChange(shiftCalendarDate(date, 1))}
        >
          <ChevronRight />
        </Button>
        <Button variant="outline" size="sm" onClick={() => onDateChange(todayDate(timeZone))}>
          Hoje
        </Button>
      </div>

      <Separator orientation="vertical" className="hidden h-5 sm:block" />

      <Select
        value={professionalId || ALL}
        onValueChange={(v) => onProfessionalChange(v === ALL ? "" : v)}
      >
        <SelectTrigger className="w-56">
          <SelectValue placeholder="Todos os profissionais" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>Todos os profissionais</SelectItem>
          {professionals.map((p) => (
            <SelectItem key={p.id} value={p.id}>
              {p.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <div className="ml-auto">
        <StatusLegend />
      </div>
    </div>
  );
}
