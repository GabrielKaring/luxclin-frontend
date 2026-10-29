import { formatTime } from "@/shared/lib/datetime";
import { formatAppointmentDate, type AppointmentConfirmation } from "../lib/confirmation";

export function AppointmentSummary({
  confirmation,
}: Readonly<{ confirmation: AppointmentConfirmation }>) {
  const { clinicName, startsAt, timeZone } = confirmation;

  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 rounded-md bg-neutral-50 p-3 text-body-sm">
      <dt className="text-neutral-600">Clínica</dt>
      <dd className="font-semibold text-neutral-800">{clinicName}</dd>
      <dt className="text-neutral-600">Data</dt>
      <dd className="text-neutral-800">{formatAppointmentDate(startsAt, timeZone)}</dd>
      <dt className="text-neutral-600">Horário</dt>
      <dd className="lux-num text-neutral-800">{formatTime(startsAt, timeZone)}</dd>
    </dl>
  );
}
