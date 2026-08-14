import { BusinessHoursSection } from "@/features/clinic-settings/components/BusinessHoursSection";
import { CommissionModeSection } from "@/features/clinic-settings/components/CommissionModeSection";
import { UsersTable } from "@/features/users/components/UsersTable";
import { requireSession, type SessionResult } from "@/shared/lib/require-session";
import { hasPrivilegedRole } from "@/shared/types/user";
import { LuxAccessDenied, LuxAccessUnconfirmed, LuxProfileUnavailable } from "@/shared/ui";

function renderContent(result: SessionResult) {
  if (result.status === "unavailable") {
    return <LuxProfileUnavailable />;
  }

  if (result.status === "forbidden") {
    return <LuxAccessUnconfirmed />;
  }

  if (!hasPrivilegedRole(result.user.roles)) {
    return (
      <LuxAccessDenied message="Seu perfil não tem acesso às configurações da clínica. Fale com um administrador se precisar dele." />
    );
  }

  return (
    <>
      <BusinessHoursSection />

      <CommissionModeSection />

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Gestão de Usuários</h2>
          <p className="text-sm text-muted-foreground">
            Convide, edite e desative colaboradores da clínica.
          </p>
        </div>
        <UsersTable />
      </section>
    </>
  );
}

export default async function ConfiguracoesPage() {
  const result = await requireSession();

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Configurações</h1>
        <p className="text-muted-foreground">Gerencie a equipe e os acessos da clínica.</p>
      </div>

      {renderContent(result)}
    </div>
  );
}
