import { BusinessHoursSection } from "@/features/clinic-settings/components/BusinessHoursSection";
import { CommissionModeSection } from "@/features/clinic-settings/components/CommissionModeSection";
import { ChangePasswordForm } from "@/features/auth/components/ChangePasswordForm";
import { UsersTable } from "@/features/users/components/UsersTable";
import { requireSession, type SessionResult } from "@/shared/lib/require-session";
import { hasPrivilegedRole } from "@/shared/types/user";
import { LuxAccessUnconfirmed, LuxPageHeader, LuxProfileUnavailable } from "@/shared/ui";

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
          <h2 className="text-h3">Gestão de usuários</h2>
          <p className="text-body-sm text-neutral-600">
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
    <div>
      <LuxPageHeader title="Configurações" subtitle="Ajustes disponíveis para o seu perfil." />

      <div className="space-y-6">{renderContent(result)}</div>
    </div>
  );
}
