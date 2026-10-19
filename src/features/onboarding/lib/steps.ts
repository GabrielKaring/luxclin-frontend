import type { OnboardingStep } from "@/shared/types/onboarding";

export const FLOW_STEPS = [
  { step: "setting_password", label: "Senha" },
  { step: "profile_setup", label: "Seus dados" },
  { step: "clinic_setup", label: "Sua clínica" },
  { step: "preferences", label: "Preferências" },
] as const;

export function stepIndex(step: OnboardingStep): number {
  if (step === "registered") return 0;

  const index = FLOW_STEPS.findIndex((flowStep) => flowStep.step === step);

  return index === -1 ? FLOW_STEPS.length - 1 : index;
}
