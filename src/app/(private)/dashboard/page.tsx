import { ClinicPanel } from "@/features/dashboard/components/ClinicPanel";
import { ProfessionalPanel } from "@/features/dashboard/components/ProfessionalPanel";
import { requireSession } from "@/shared/lib/require-session";
import { hasPrivilegedRole, hasSchedulingRole, isProfessionalOnly } from "@/shared/types/user";
import { LuxPageHeader } from "@/shared/ui";

export default async function DashboardPage() {
  const result = await requireSession();
  const user = result.status === "ok" ? result.user : null;
  const showsProfessionalPanel = isProfessionalOnly(user?.roles);
  const showsClinicPanel = hasSchedulingRole(user?.roles);

  const subtitle = showsProfessionalPanel
    ? "Seus atendimentos de hoje e do mês."
    : "A operação da clínica hoje e no mês.";

  return (
    <div>
      <LuxPageHeader
        title="Dashboard"
        subtitle={showsProfessionalPanel || showsClinicPanel ? subtitle : undefined}
      />
      {showsProfessionalPanel && <ProfessionalPanel timeZone={user?.clinicTimezone ?? undefined} />}
      {showsClinicPanel && (
        <ClinicPanel
          usesCommission={user?.usesCommission ?? false}
          showsFinancial={hasPrivilegedRole(user?.roles)}
          timeZone={user?.clinicTimezone ?? undefined}
        />
      )}
      {!showsProfessionalPanel && !showsClinicPanel && (
        <p className="text-body-sm text-neutral-600">Bem-vindo ao Luxclin.</p>
      )}
    </div>
  );
}
