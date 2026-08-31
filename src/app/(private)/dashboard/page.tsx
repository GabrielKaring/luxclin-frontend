import { ProfessionalPanel } from "@/features/dashboard/components/ProfessionalPanel";
import { requireSession } from "@/shared/lib/require-session";
import { isProfessionalOnly } from "@/shared/types/user";
import { LuxPageHeader } from "@/shared/ui";

export default async function DashboardPage() {
  const result = await requireSession();
  const showsProfessionalPanel = result.status === "ok" && isProfessionalOnly(result.user.roles);

  return (
    <div>
      <LuxPageHeader
        title="Dashboard"
        subtitle={showsProfessionalPanel ? "Seus atendimentos de hoje e do mês." : undefined}
      />
      {showsProfessionalPanel ? (
        <ProfessionalPanel timeZone={result.user.clinicTimezone ?? undefined} />
      ) : (
        <p className="text-muted-foreground">Bem-vindo ao Luxclin.</p>
      )}
    </div>
  );
}
