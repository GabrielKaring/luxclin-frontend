"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui";
import { shiftCalendarDate, todayDate } from "@/shared/lib/datetime";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";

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

function formatFull(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  });
}

export function AgendaToolbar({
  date,
  onDateChange,
  professionalId,
  onProfessionalChange,
  professionals,
}: Readonly<AgendaToolbarProps>) {
  const timeZone = useClinicTimezone();

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <Button variant="outline" size="icon" aria-label="Dia anterior" onClick={() => onDateChange(shiftCalendarDate(date, -1))}>
          <ChevronLeft className="size-4" />
        </Button>
        <Button variant="outline" size="sm" onClick={() => onDateChange(todayDate(timeZone))}>
          Hoje
        </Button>
        <Button variant="outline" size="icon" aria-label="Próximo dia" onClick={() => onDateChange(shiftCalendarDate(date, 1))}>
          <ChevronRight className="size-4" />
        </Button>
        <span className="ml-1 text-sm font-medium capitalize text-neutral-800">{formatFull(date)}</span>
      </div>

      <Select
        value={professionalId || ALL}
        onValueChange={(v) => onProfessionalChange(v === ALL ? "" : v)}
      >
        <SelectTrigger className="w-56"><SelectValue placeholder="Todos os profissionais" /></SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>Todos os profissionais</SelectItem>
          {professionals.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}
