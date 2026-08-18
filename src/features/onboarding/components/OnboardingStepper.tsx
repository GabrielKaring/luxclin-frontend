import { cn } from "@/shared/lib/utils";
import { FLOW_STEPS } from "../lib/steps";

export function OnboardingStepper({ current }: Readonly<{ current: number }>) {
  const active = Math.min(Math.max(current, 0), FLOW_STEPS.length - 1);

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <span className="text-caption font-semibold uppercase tracking-wide text-neutral-500">
          Passo {active + 1} de {FLOW_STEPS.length}
        </span>
        <span className="text-body-sm text-neutral-600">{FLOW_STEPS[active].label}</span>
      </div>

      <div className="flex gap-1.5" aria-hidden="true">
        {FLOW_STEPS.map((flowStep, index) => (
          <span
            key={flowStep.step}
            className={cn(
              "h-1.5 flex-1 rounded-full",
              index <= active ? "bg-primary-600" : "bg-neutral-200",
            )}
          />
        ))}
      </div>
    </div>
  );
}
