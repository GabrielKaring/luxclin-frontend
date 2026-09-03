import { ONBOARDING_ROUTE } from "@/shared/lib/routes";

export function onboardingHref(token?: string): string {
  return token ? `${ONBOARDING_ROUTE}?token=${encodeURIComponent(token)}` : ONBOARDING_ROUTE;
}
