import { Suspense } from "react";
import { BusinessHoursSection } from "@/features/clinic-settings/components/BusinessHoursSection";
import { ClinicProfileSection } from "@/features/clinic-settings/components/ClinicProfileSection";
import { CommissionModeSection } from "@/features/clinic-settings/components/CommissionModeSection";
import { NotificationsSection } from "@/features/clinic-settings/components/NotificationsSection";
import { SettingsSections } from "@/features/clinic-settings/components/SettingsSections";
import { ChangePasswordForm } from "@/features/auth/components/ChangePasswordForm";
import { SessionsSection } from "@/features/auth/components/SessionsSection";
import { UsersTable } from "@/features/users/components/UsersTable";
import { requireSession, type SessionResult } from "@/shared/lib/require-session";
import { hasPrivilegedRole } from "@/shared/types/user";
import {
  LuxAccessUnconfirmed,
  LuxLinesSkeleton,
  LuxPageHeader,
  LuxProfileUnavailable,
} from "@/shared/ui";

const securitySection = (
  <>
    <ChangePasswordForm />
    <SessionsSection />
  </>
);

const clinicSections = {
  clinic: (
    <>
      <ClinicProfileSection />
      <BusinessHoursSection />
      <CommissionModeSection />
    </>
  ),
  team: (
    <section className="space-y-4">
      <div>
        <h2 className="text-h3">Gestão de usuários</h2>
        <p className="text-body-sm text-neutral-600">
          Convide, edite e desative colaboradores da clínica.
        </p>
      </div>
      <UsersTable />
    </section>
  ),
  notifications: <NotificationsSection />,
};

function renderContent(result: SessionResult) {
  if (result.status === "unavailable") {
    return <LuxProfileUnavailable />;
  }

  if (result.status === "forbidden") {
    return <LuxAccessUnconfirmed />;
  }

  const sections = hasPrivilegedRole(result.user.roles)
    ? { ...clinicSections, security: securitySection }
    : { security: securitySection };

  return (
    <Suspense fallback={<LuxLinesSkeleton label="Carregando configurações" />}>
      <SettingsSections sections={sections} />
    </Suspense>
  );
}

export default async function ConfiguracoesPage() {
  const result = await requireSession();

  return (
    <div>
      <LuxPageHeader title="Configurações" subtitle="Ajustes disponíveis para o seu perfil." />

      {renderContent(result)}
    </div>
  );
}
