import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import {
  AppLayout,
  Button,
  LuxAccessUnconfirmed,
  LuxclinMark,
  LuxclinWordmark,
  LuxProfileUnavailable,
  MobileNavProvider,
} from "@/shared/ui";
import { signOutAction } from "@/features/auth/actions";
import { AccessBanner } from "@/features/billing/components/AccessBanner";
import { accessBanner } from "@/features/billing/lib/accessBanner";
import { SetupTourButton } from "@/features/setup-tour/components/SetupTourButton";
import { SetupTourProvider } from "@/features/setup-tour/components/SetupTourProvider";
import { ClinicBillingProvider } from "@/shared/providers/clinic-billing-provider";
import { ClinicTimezoneProvider } from "@/shared/providers/clinic-timezone-provider";
import { PermissionsProvider } from "@/shared/providers/permissions-provider";
import { safeTimeZone } from "@/shared/lib/datetime";
import { requireSession } from "@/shared/lib/require-session";
import { ONBOARDING_ROUTE } from "@/shared/lib/routes";
import { ROLE_LABELS, type UserRole } from "@/shared/types/user";

function FallbackShell({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="min-h-dvh bg-canvas">
      <header className="border-b border-neutral-200 bg-surface">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
          <span className="flex items-center gap-2">
            <LuxclinMark size="sm" />
            <LuxclinWordmark size="sm" />
          </span>
          <form action={signOutAction}>
            <Button type="submit" variant="ghost" size="sm">
              <LogOut className="size-4" />
              Sair
            </Button>
          </form>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-4 py-8">{children}</div>
    </div>
  );
}

export default async function PrivateLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const result = await requireSession();

  if (result.status === "forbidden") {
    return (
      <FallbackShell>
        <LuxAccessUnconfirmed />
      </FallbackShell>
    );
  }

  if (result.status === "unavailable") {
    return (
      <FallbackShell>
        <LuxProfileUnavailable />
      </FallbackShell>
    );
  }

  const { user } = result;
  const roles = user.roles;

  if (roles.includes("client")) {
    redirect("/portal");
  }

  if (!user.onboardingCompleted) {
    redirect(ONBOARDING_ROUTE);
  }

  const features = { usesCommission: user.usesCommission };

  return (
    <PermissionsProvider permissions={user.permissions}>
      <MobileNavProvider>
        <SetupTourProvider
          permissions={user.permissions}
          features={features}
          tourCompletedAt={user.setupTourCompletedAt}
        >
          <AppLayout
            user={{ name: user.name, role: ROLE_LABELS[roles[0] as UserRole] ?? roles[0] ?? "" }}
            permissions={user.permissions}
            features={features}
            onLogout={signOutAction}
            help={<SetupTourButton />}
            notice={
              <AccessBanner
                banner={accessBanner(user.access, user.billing, safeTimeZone(user.clinicTimezone))}
              />
            }
          >
            <ClinicTimezoneProvider timezone={user.clinicTimezone}>
              <ClinicBillingProvider billing={user.billing}>{children}</ClinicBillingProvider>
            </ClinicTimezoneProvider>
          </AppLayout>
        </SetupTourProvider>
      </MobileNavProvider>
    </PermissionsProvider>
  );
}
