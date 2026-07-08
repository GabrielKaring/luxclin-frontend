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

function shiftDay(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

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
}: AgendaToolbarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <Button variant="outline" size="icon" aria-label="Dia anterior" onClick={() => onDateChange(shiftDay(date, -1))}>
          <ChevronLeft className="size-4" />
        </Button>
        <Button variant="outline" size="sm" onClick={() => onDateChange(new Date().toISOString().slice(0, 10))}>
          Hoje
        </Button>
        <Button variant="outline" size="icon" aria-label="Próximo dia" onClick={() => onDateChange(shiftDay(date, 1))}>
          <ChevronRight className="size-4" />
        </Button>
        <span className="ml-1 text-sm font-medium capitalize text-neutral-700">{formatFull(date)}</span>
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
