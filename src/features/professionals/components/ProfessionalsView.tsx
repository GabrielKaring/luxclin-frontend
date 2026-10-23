"use client";

import { useState } from "react";
import { Search, UserCog, UserPlus } from "lucide-react";
import { useProfessionalOptions } from "@/shared/api/lookups";
import { accessRestriction, isAccessDenied } from "@/shared/lib/http-error";
import {
  AccessRestrictionNotice,
  Button,
  Input,
  LuxAccessUnconfirmed,
  LuxCardGridSkeleton,
  LuxEmptyState,
  LuxLoadFailed,
  LuxPageHeader,
  LuxRetryButton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/shared/ui";
import { useCan } from "@/shared/providers/permissions-provider";
import type { Professional } from "@/shared/types/professional";
import { useTeamMetrics } from "../hooks/useTeamMetrics";
import {
  filterTeam,
  isTeamTab,
  TEAM_TAB_LABELS,
  TEAM_TABS,
  tabCounts,
  type TeamTab,
} from "../lib/filters";
import { jobTitleSuggestions } from "@/shared/lib/job-titles";
import { canChangeActive } from "../lib/status";
import { AbsencesDrawer } from "./AbsencesDrawer";
import type { ProfessionalActions } from "./ProfessionalActionsMenu";
import { ProfessionalFormDrawer } from "./ProfessionalFormDrawer";
import { ProfessionalsGrid } from "./ProfessionalsGrid";
import { ProfessionalsIndicators } from "./ProfessionalsIndicators";
import { ProfessionalStatusDialog } from "./ProfessionalStatusDialog";

const TITLE = "Profissionais";

function NewProfessionalButton({ onClick }: Readonly<{ onClick: () => void }>) {
  return (
    <Button onClick={onClick}>
      <UserPlus />
      Novo profissional
    </Button>
  );
}

function subtitle(professionals: readonly Professional[] | undefined): string | undefined {
  if (!professionals) return undefined;

  const active = professionals.filter((professional) => professional.is_active).length;

  return `${professionals.length} na equipe · ${active} ${active === 1 ? "ativo" : "ativos"}`;
}

interface ProfessionalsViewProps {
  usesCommission: boolean;
  currentUserEmail: string;
}

export function ProfessionalsView({
  usesCommission,
  currentUserEmail,
}: Readonly<ProfessionalsViewProps>) {
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<TeamTab>("all");
  const [drawer, setDrawer] = useState<{ professional?: Professional } | null>(null);
  const [absencesOf, setAbsencesOf] = useState<Professional | null>(null);
  const [statusOf, setStatusOf] = useState<Professional | null>(null);
  const canManage = useCan("professionals.manage");
  const viewsReports = useCan("financial.view-reports");
  const team = useProfessionalOptions();
  const metrics = useTeamMetrics({ enabled: viewsReports });

  if (team.isError && isAccessDenied(team.error)) {
    const restriction = accessRestriction(team.error);

    return (
      <div>
        <LuxPageHeader title={TITLE} />
        {restriction ? <AccessRestrictionNotice restriction={restriction} /> : <LuxAccessUnconfirmed />}
      </div>
    );
  }

  const counts = team.data ? tabCounts(team.data) : undefined;
  const openCreate = () => setDrawer({});
  const actions: ProfessionalActions = {
    onEdit: (professional) => setDrawer({ professional }),
    onAbsences: setAbsencesOf,
    onToggleActive: setStatusOf,
    canToggleActive: (professional) => canChangeActive(professional, currentUserEmail),
  };

  return (
    <div>
      <LuxPageHeader
        title={TITLE}
        subtitle={subtitle(team.data)}
        actions={canManage && <NewProfessionalButton onClick={openCreate} />}
      />

      {viewsReports && <ProfessionalsIndicators metrics={metrics} usesCommission={usesCommission} />}

      <div className="mt-6">
        {team.isPending && (
          <LuxCardGridSkeleton
            label="Carregando profissionais"
            rows={4}
            className="sm:grid-cols-1 md:grid-cols-2 lg:grid-cols-2"
          />
        )}

        {team.isError && (
          <LuxLoadFailed
            title="Não foi possível carregar os profissionais"
            action={<LuxRetryButton isFetching={team.isFetching} onRetry={team.refetch} />}
          />
        )}

        {!team.isError && team.data?.length === 0 && (
          <LuxEmptyState
            variant="first-use"
            icon={<UserCog />}
            title={
              canManage
                ? "Cadastre a equipe e distribua os atendimentos na agenda"
                : "A clínica ainda não tem profissionais cadastrados"
            }
            message="Com cada profissional cadastrado, você acompanha a produção de cada um."
            action={canManage ? <NewProfessionalButton onClick={openCreate} /> : undefined}
          />
        )}

        {!team.isError && team.data && team.data.length > 0 && (
          <Tabs value={tab} onValueChange={(value) => isTeamTab(value) && setTab(value)}>
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative w-full max-w-sm">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-500" />
                <Input
                  type="search"
                  aria-label="Buscar profissional"
                  placeholder="Buscar por nome, função, registro ou especialidade"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  className="pl-9"
                />
              </div>
              <TabsList aria-label="Situação do profissional">
                {TEAM_TABS.map((value) => (
                  <TabsTrigger key={value} value={value}>
                    {TEAM_TAB_LABELS[value]}
                    <span className="lux-num ml-1.5">{counts?.[value]}</span>
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>

            <TabsContent value={tab} className="pt-6">
              <ProfessionalsGrid
                professionals={filterTeam(team.data, tab, search)}
                metrics={metrics.current}
                usesCommission={usesCommission}
                search={search}
                filterLabel={tab === "all" ? undefined : TEAM_TAB_LABELS[tab]}
                onClearSearch={() => {
                  setSearch("");
                  setTab("all");
                }}
                actions={actions}
              />
            </TabsContent>
          </Tabs>
        )}
      </div>

      {drawer && (
        <ProfessionalFormDrawer
          professional={drawer.professional}
          jobTitleSuggestions={jobTitleSuggestions(team.data)}
          onClose={() => setDrawer(null)}
        />
      )}

      {absencesOf && (
        <AbsencesDrawer professional={absencesOf} onClose={() => setAbsencesOf(null)} />
      )}

      {statusOf && (
        <ProfessionalStatusDialog professional={statusOf} onClose={() => setStatusOf(null)} />
      )}
    </div>
  );
}
