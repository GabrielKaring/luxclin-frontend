import { BusinessHoursSection } from "@/features/clinic-settings/components/BusinessHoursSection";
import { CommissionModeSection } from "@/features/clinic-settings/components/CommissionModeSection";
import { ChangePasswordForm } from "@/features/auth/components/ChangePasswordForm";
import { UsersTable } from "@/features/users/components/UsersTable";
import { requireSession, type SessionResult } from "@/shared/lib/require-session";
import { hasPrivilegedRole } from "@/shared/types/user";
import { LuxAccessUnconfirmed, LuxProfileUnavailable } from "@/shared/ui";

function renderClinicSettings(result: SessionResult) {
  if (result.status !== "ok" || !hasPrivilegedRole(result.user.roles)) {
    return null;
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

function renderContent(result: SessionResult) {
  if (result.status === "unavailable") {
    return <LuxProfileUnavailable />;
  }

  if (result.status === "forbidden") {
    return <LuxAccessUnconfirmed />;
  }

  return (
    <>
      <ChangePasswordForm />

      {renderClinicSettings(result)}
    </>
  );
}

export default async function ConfiguracoesPage() {
  const result = await requireSession();

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Configurações</h1>
        <p className="text-muted-foreground">Ajustes disponíveis para o seu perfil.</p>
      </div>

      {renderContent(result)}
    </div>
  );
}
