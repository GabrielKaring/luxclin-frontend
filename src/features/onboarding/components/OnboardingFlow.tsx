import { LuxEmptyState } from "@/shared/ui";
import type { OnboardingStep } from "@/shared/types/onboarding";
import { stepIndex } from "../lib/steps";
import { OnboardingStepper } from "./OnboardingStepper";
import { PasswordStep } from "./PasswordStep";
import { ProfileStep } from "./ProfileStep";

export function OnboardingFlow({ step }: Readonly<{ step: OnboardingStep }>) {
  const current = stepIndex(step);

  return (
    <div className="space-y-6">
      <OnboardingStepper current={current} />
      {current === 0 && <PasswordStep />}
      {current === 1 && <ProfileStep />}
      {current > 1 && (
        <LuxEmptyState
          title="Vamos continuar o cadastro da sua clínica"
          message="Retomamos do ponto em que você parou."
        />
      )}
    </div>
  );
}
