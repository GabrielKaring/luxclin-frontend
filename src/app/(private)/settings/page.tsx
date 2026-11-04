import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { BusinessHoursSection } from "@/features/clinic-settings/components/BusinessHoursSection";
import { ClinicProfileSection } from "@/features/clinic-settings/components/ClinicProfileSection";
import { CommissionModeSection } from "@/features/clinic-settings/components/CommissionModeSection";
import { NotificationsSection } from "@/features/clinic-settings/components/NotificationsSection";
import type { SettingsSection } from "@/features/clinic-settings/components/SettingsNav";
import { SettingsSections } from "@/features/clinic-settings/components/SettingsSections";
import { ChangePasswordForm } from "@/features/auth/components/ChangePasswordForm";
import { EmailAccessSection } from "@/features/auth/components/EmailAccessSection";
import { SessionsSection } from "@/features/auth/components/SessionsSection";
import { SubscriptionSummary } from "@/features/billing/components/SubscriptionSummary";
import { PatientImportSection } from "@/features/patient-import/components/PatientImportSection";
import { SetupTourHelpSection } from "@/features/setup-tour/components/SetupTourHelpSection";
import { PermissionMatrixSection } from "@/features/team-permissions/components/PermissionMatrixSection";
import { UsersTable } from "@/features/users/components/UsersTable";
import { can } from "@/shared/lib/can";
import type { CurrentUser } from "@/shared/lib/get-current-user";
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
    <NotificationsSection />
  </>
);

function teamSection(managesUsers: boolean, managesTeam: boolean) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-h2">Gestão de usuários</h2>
        <p className="text-body-sm text-neutral-600">
          {managesUsers
            ? "Convide, edite e desative colaboradores da clínica."
            : "Colaboradores da clínica e o papel de cada um."}
        </p>
        {managesTeam && (
          <Link
            href="/settings?section=permissions"
            replace
            scroll={false}
            className="inline-flex items-center text-body-sm font-semibold text-action underline-offset-4 hover:underline pointer-coarse:min-h-11"
          >
            Ver o que cada papel pode fazer
          </Link>
        )}
      </div>
      <UsersTable />
    </section>
  );
}

function sectionsFor({ permissions, billing, access, plan }: CurrentUser) {
  const sections: Partial<Record<SettingsSection, ReactNode>> = {};

  if (can(permissions, "settings.view-clinic")) sections.clinic = clinicSection;
  if (can(permissions, "users.view")) {
    sections.team = teamSection(
      can(permissions, "users.manage"),
      can(permissions, "settings.manage-team"),
    );
  }
  if (can(permissions, "settings.manage-team")) sections.permissions = <PermissionMatrixSection />;
  if (can(permissions, "settings.manage-clinic") && can(permissions, "patients.create")) {
    sections.import = <PatientImportSection access={access} />;
  }
  if (billing?.canManage) {
    sections.subscription = <SubscriptionSummary access={access} plan={plan} />;
  }
  sections.security = securitySection;
  sections.help = <SetupTourHelpSection />;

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
      <SettingsSections sections={sectionsFor(result.user)} />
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
