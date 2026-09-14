import { ClinicPanel } from "@/features/dashboard/components/ClinicPanel";
import { ProfessionalPanel } from "@/features/dashboard/components/ProfessionalPanel";
import { greetingFor, todayLabel } from "@/features/dashboard/lib/header";
import { requireSession } from "@/shared/lib/require-session";
import { hasPrivilegedRole, hasSchedulingRole, isProfessionalOnly } from "@/shared/types/user";
import { LuxPageHeader } from "@/shared/ui";

export default async function DashboardPage() {
  const result = await requireSession();
  const user = result.status === "ok" ? result.user : null;
  const showsProfessionalPanel = isProfessionalOnly(user?.roles);
  const showsClinicPanel = hasSchedulingRole(user?.roles);
  const timeZone = user?.clinicTimezone ?? undefined;
  const greeting = greetingFor(user?.name, timeZone);
  const today = todayLabel(timeZone);

  if (showsProfessionalPanel) {
    return <ProfessionalPanel greeting={greeting} today={today} timeZone={timeZone} />;
  }

  if (showsClinicPanel) {
    return (
      <ClinicPanel
        greeting={greeting}
        today={today}
        usesCommission={user?.usesCommission ?? false}
        showsFinancial={hasPrivilegedRole(user?.roles)}
        timeZone={timeZone}
      />
    );
  }

  return (
    <div>
      <LuxPageHeader title={greeting} subtitle={today} />
      <p className="text-body-sm text-neutral-600">Bem-vindo ao Luxclin.</p>
    </div>
  );
}
