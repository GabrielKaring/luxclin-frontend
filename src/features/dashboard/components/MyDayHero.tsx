import { formatTime } from "@/shared/lib/datetime";
import { Card } from "@/shared/ui";
import type { MyDayHeroPick } from "../lib/myDay";

const REGION_NAMES: Record<MyDayHeroPick["eyebrow"], string> = {
  Agora: "Atendimento atual",
  "A seguir": "Próximo atendimento",
};

interface MyDayHeroProps {
  pick: MyDayHeroPick;
  action?: React.ReactNode;
  timeZone?: string;
}

export function MyDayHero({ pick, action, timeZone }: Readonly<MyDayHeroProps>) {
  const { eyebrow, appointment } = pick;
  const details = [appointment.procedure_name ?? "Procedimento removido", appointment.room_name]
    .filter(Boolean)
    .join(" · ");

  return (
    <section aria-label={REGION_NAMES[eyebrow]}>
      <Card hero className="flex flex-col gap-4 p-5 sm:p-6">
        <div>
          <p className="text-eyebrow mb-2">{eyebrow}</p>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-stat lux-num">{formatTime(appointment.scheduled_at, timeZone)}</span>
            <span className="text-h2 min-w-0 break-words">
              {appointment.patient_name ?? "Paciente removido"}
            </span>
          </div>
          <p className="text-body-sm text-neutral-600 mt-1 break-words">{details}</p>
        </div>
        {action}
      </Card>
    </section>
  );
}
