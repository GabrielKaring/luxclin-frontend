import type { OnboardingStep } from "@/shared/types/onboarding";
import { stepIndex } from "../lib/steps";
import { OnboardingStepper } from "./OnboardingStepper";
import { PasswordStep } from "./PasswordStep";
import { ProfileStep } from "./ProfileStep";
import { ClinicStep } from "./ClinicStep";
import { PreferencesStep } from "./PreferencesStep";

interface OnboardingFlowProps {
  step: OnboardingStep;
  cnpj: string | null;
}

export function OnboardingFlow({ step, cnpj }: Readonly<OnboardingFlowProps>) {
  const current = stepIndex(step);

  return (
    <div className="space-y-6">
      <OnboardingStepper current={current} />
      {current === 0 && <PasswordStep />}
      {current === 1 && <ProfileStep />}
      {current === 2 && <ClinicStep cnpj={cnpj} />}
      {current === 3 && <PreferencesStep />}
    </div>
  );
}
