import type { ClinicSettingsSchema } from "../schemas";
import { BUSINESS_WEEKDAYS, WEEKDAYS } from "./weekdays";
import type { ClinicBusinessHour } from "@/shared/types/clinic";

type FormDays = ClinicSettingsSchema["business_hours"];

export function toFormDays(businessHours: ClinicBusinessHour[] | undefined): FormDays {
  return WEEKDAYS.map(({ value }) => {
    const day = businessHours?.find((hour) => hour.weekday === value);

    return {
      weekday: value,
      is_open: day?.is_open ?? false,
      opening_time: day?.opening_time ?? null,
      closing_time: day?.closing_time ?? null,
    };
  });
}

export function toPayloadDays(days: FormDays): FormDays {
  return days.map((day) =>
    day.is_open ? day : { ...day, opening_time: null, closing_time: null },
  );
}

export function copyTargets(days: FormDays, sourceIndex: number): number[] {
  return days.reduce<number[]>((targets, day, index) => {
    if (index !== sourceIndex && BUSINESS_WEEKDAYS.includes(day.weekday)) {
      targets.push(index);
    }

    return targets;
  }, []);
}
