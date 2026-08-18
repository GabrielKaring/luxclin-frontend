import { redirect } from "next/navigation";
import { getCurrentUserResult, type CurrentUser } from "@/shared/lib/get-current-user";
import { getSession } from "@/shared/lib/get-session";
import { ONBOARDING_ROUTE } from "@/shared/lib/routes";
import { AuthenticatedElsewhere } from "./AuthenticatedElsewhere";
import { InviteOrientation } from "./InviteOrientation";
import { OnboardingFlow } from "./OnboardingFlow";
import { OnboardingEntry } from "./OnboardingEntry";
import { OnboardingShell } from "./OnboardingShell";
import { SessionCheckFailed } from "./SessionCheckFailed";
import { SignOutButton, type SignOutAction } from "./SignOutButton";
import { onboardingHref } from "../lib/href";

interface OnboardingGateProps {
  token?: string;
  onSignOut: SignOutAction;
}

function ActiveSession({
  user,
  token,
  onSignOut,
}: Readonly<OnboardingGateProps & { user: CurrentUser }>) {
  if (user.onboardingCompleted) {
    if (!token) redirect("/dashboard");

    return <AuthenticatedElsewhere onSignOut={onSignOut} />;
  }

  if (token) redirect(ONBOARDING_ROUTE);

  return (
    <OnboardingShell footer={<SignOutButton onSignOut={onSignOut} />}>
      <OnboardingFlow step={user.onboardingStep} cnpj={user.clinicDocument} />
    </OnboardingShell>
  );
}

async function Visitor({ token }: Readonly<{ token?: string }>) {
  const { refreshToken } = await getSession();

  if (refreshToken) {
    redirect(`/api/auth/session-expired?next=${encodeURIComponent(onboardingHref(token))}`);
  }

  if (!token) return <InviteOrientation />;

  return (
    <OnboardingShell>
      <OnboardingEntry token={token} />
    </OnboardingShell>
  );
}

export async function OnboardingGate({ token, onSignOut }: Readonly<OnboardingGateProps>) {
  const session = await getCurrentUserResult();

  if (session.status === "ok") {
    return <ActiveSession user={session.user} token={token} onSignOut={onSignOut} />;
  }

  if (session.status === "unidentified") {
    return <Visitor token={token} />;
  }

  return <SessionCheckFailed token={token} />;
}
