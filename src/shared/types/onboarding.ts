/** Passos do cadastro da clínica, na ordem em que o backend os percorre. */
export const ONBOARDING_STEPS = [
  "registered",
  "setting_password",
  "profile_setup",
  "clinic_setup",
  "preferences",
  "completed",
] as const;

export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

export function isOnboardingStep(value: unknown): value is OnboardingStep {
  return ONBOARDING_STEPS.includes(value as OnboardingStep);
}
