import { signOutAction } from "@/features/auth/actions";
import { OnboardingGate } from "@/features/onboarding/components/OnboardingGate";

interface OnboardingPageProps {
  searchParams: Promise<{ token?: string | string[] }>;
}

export default async function OnboardingPage({
  searchParams,
}: Readonly<OnboardingPageProps>) {
  const { token: rawToken } = await searchParams;
  const token = Array.isArray(rawToken) ? rawToken[0] : rawToken;

  return <OnboardingGate token={token} onSignOut={signOutAction} />;
}
