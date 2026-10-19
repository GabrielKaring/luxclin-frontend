"use client";

import { Controller, type Control, type FieldValues, type Path } from "react-hook-form";
import {
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui";
import { formatTime } from "@/shared/lib/datetime";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";

interface TimeSlotFieldProps<T extends FieldValues> {
  control: Control<T>;
  name: Path<T>;
  error?: string;
  slots?: string[];
  isLoading: boolean;
  isError: boolean;
  enabled: boolean;
}

export function TimeSlotField<T extends FieldValues>({
  control,
  name,
  error,
  slots,
  isLoading,
  isError,
  enabled,
}: Readonly<TimeSlotFieldProps<T>>) {
  const timeZone = useClinicTimezone();
  const useFreeInput = !enabled || isError;
  const hint = !enabled
    ? "Escolha procedimento, profissional e data para ver os horários livres."
    : isError
      ? "Não foi possível carregar os horários; informe manualmente."
      : isLoading
        ? "Carregando horários..."
        : slots?.length === 0
          ? "Nenhum horário livre neste dia."
          : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="time">Horário *</Label>
      <Controller
        control={control}
        name={name}
        render={({ field }) =>
          useFreeInput ? (
            <Input id="time" type="time" value={field.value ?? ""} onChange={field.onChange} />
          ) : (
            <Select
              value={field.value ?? ""}
              onValueChange={field.onChange}
              disabled={isLoading || slots?.length === 0}
            >
              <SelectTrigger id="time"><SelectValue placeholder="Selecione o horário" /></SelectTrigger>
              <SelectContent>
                {(slots ?? []).map((iso) => (
                  <SelectItem key={iso} value={formatTime(iso, timeZone)}>
                    {formatTime(iso, timeZone)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )
        }
      />
      {hint && !error && <p className="text-body-sm text-neutral-600">{hint}</p>}
      {error && <p className="text-body-sm text-danger-fg">{error}</p>}
    </div>
  );
}
