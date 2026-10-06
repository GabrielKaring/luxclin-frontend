import { ClinicPanel } from "@/features/dashboard/components/ClinicPanel";
import { ProfessionalPanel } from "@/features/dashboard/components/ProfessionalPanel";
import { greetingFor, todayLabel } from "@/features/dashboard/lib/header";
import { can } from "@/shared/lib/can";
import { requireSession } from "@/shared/lib/require-session";
import { LuxPageHeader } from "@/shared/ui";

export default async function DashboardPage() {
  const result = await requireSession();
  const user = result.status === "ok" ? result.user : null;
  const timeZone = user?.clinicTimezone ?? undefined;
  const greeting = greetingFor(user?.name, timeZone);
  const today = todayLabel(timeZone);

  if (can(user?.permissions, "dashboard.view")) {
    return (
      <ClinicPanel
        greeting={greeting}
        today={today}
        usesCommission={user?.usesCommission ?? false}
        timeZone={timeZone}
      />
    );
  }

  if (can(user?.permissions, "appointments.view-own")) {
    return <ProfessionalPanel greeting={greeting} today={today} timeZone={timeZone} />;
  }

  return (
    <div>
      <LuxPageHeader title={greeting} subtitle={today} />
      <p className="text-body-sm text-neutral-600">Bem-vindo ao Luxclin.</p>
    </div>
  );
}
