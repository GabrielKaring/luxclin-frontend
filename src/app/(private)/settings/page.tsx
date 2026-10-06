import { Suspense, type ReactNode } from "react";
import { BusinessHoursSection } from "@/features/clinic-settings/components/BusinessHoursSection";
import { ClinicProfileSection } from "@/features/clinic-settings/components/ClinicProfileSection";
import { CommissionModeSection } from "@/features/clinic-settings/components/CommissionModeSection";
import type { SettingsSection } from "@/features/clinic-settings/components/SettingsNav";
import { SettingsSections } from "@/features/clinic-settings/components/SettingsSections";
import { ChangePasswordForm } from "@/features/auth/components/ChangePasswordForm";
import { EmailAccessSection } from "@/features/auth/components/EmailAccessSection";
import { SessionsSection } from "@/features/auth/components/SessionsSection";
import { PermissionMatrixSection } from "@/features/team-permissions/components/PermissionMatrixSection";
import { UsersTable } from "@/features/users/components/UsersTable";
import { can } from "@/shared/lib/can";
import { requireSession, type SessionResult } from "@/shared/lib/require-session";
import {
  LuxAccessUnconfirmed,
  LuxLinesSkeleton,
  LuxPageHeader,
  LuxProfileUnavailable,
} from "@/shared/ui";

const securitySection = (
  <>
    <EmailAccessSection />
    <ChangePasswordForm />
    <SessionsSection />
  </>
);

const clinicSection = (
  <>
    <ClinicProfileSection />
    <BusinessHoursSection />
    <CommissionModeSection />
  </>
);

function teamSection(managesUsers: boolean) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-h3">Gestão de usuários</h2>
        <p className="text-body-sm text-neutral-600">
          {managesUsers
            ? "Convide, edite e desative colaboradores da clínica."
            : "Colaboradores da clínica e o papel de cada um."}
        </p>
      </div>
      <UsersTable />
    </section>
  );
}

function sectionsFor(permissions: readonly string[]) {
  const sections: Partial<Record<SettingsSection, ReactNode>> = {};

  if (can(permissions, "settings.view-clinic")) sections.clinic = clinicSection;
  if (can(permissions, "users.view")) sections.team = teamSection(can(permissions, "users.manage"));
  if (can(permissions, "settings.manage-team")) sections.permissions = <PermissionMatrixSection />;
  sections.security = securitySection;

  return sections;
}

function renderContent(result: SessionResult) {
  if (result.status === "unavailable") {
    return <LuxProfileUnavailable />;
  }

  if (result.status === "forbidden") {
    return <LuxAccessUnconfirmed />;
  }

  return (
    <Suspense fallback={<LuxLinesSkeleton label="Carregando configurações" />}>
      <SettingsSections sections={sectionsFor(result.user.permissions)} />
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
