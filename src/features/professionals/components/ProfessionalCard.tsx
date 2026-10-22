"use client";

import Link from "next/link";
import { CalendarDays, Receipt } from "lucide-react";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import { useCan } from "@/shared/providers/permissions-provider";
import { cn } from "@/shared/lib/utils";
import { avatarColor, Button, Card, LuxAvatar, LuxBadge, LuxSkeleton } from "@/shared/ui";
import type { Professional } from "@/shared/types/professional";
import { roleLabel } from "@/shared/types/user";
import type { CardMetrics } from "../lib/metrics";
import { professionalStatus, roleLine } from "../lib/status";
import { type ProfessionalActions, ProfessionalActionsMenu } from "./ProfessionalActionsMenu";

interface ProfessionalCardProps {
  professional: Professional;
  metrics: CardMetrics | null;
  usesCommission: boolean;
  actions: ProfessionalActions;
}

export function ProfessionalCard({
  professional,
  metrics,
  usesCommission,
  actions,
}: Readonly<ProfessionalCardProps>) {
  const viewsReports = useCan("financial.view-reports");
  const viewsAgenda = useCan("appointments.view-all");
  const timeZone = useClinicTimezone();
  const status = professionalStatus(professional, timeZone);
  const jobLine = roleLine(professional);
  const query = `?professional=${encodeURIComponent(professional.id)}`;

  const figures = [
    { label: "Sessões · mês", value: metrics?.sessions },
    { label: "Receita · mês", value: metrics?.revenue },
    ...(usesCommission ? [{ label: "Repasse · mês", value: metrics?.commissions }] : []),
  ];

  return (
    <Card className="flex min-w-0 flex-col gap-4 p-5">
      <div className="flex items-start gap-3.5">
        <LuxAvatar name={professional.name} size="lg" color={avatarColor(professional.name)} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-h3 truncate">{professional.name}</h3>
            <LuxBadge variant={status.variant} dot>
              {status.label}
            </LuxBadge>
          </div>
          {professional.role && (
            <p className="text-caption mt-0.5 text-neutral-600">
              Papel: {roleLabel(professional.role)}
            </p>
          )}
          {jobLine && <p className="text-body-sm mt-0.5 text-neutral-600">{jobLine}</p>}
          {professional.specialties.length > 0 && (
            <ul aria-label="Especialidades" className="mt-2 flex flex-wrap gap-1.5">
              {professional.specialties.map((specialty) => (
                <li key={specialty.value}>
                  <LuxBadge variant="neutral">{specialty.label}</LuxBadge>
                </li>
              ))}
            </ul>
          )}
        </div>
        <ProfessionalActionsMenu professional={professional} actions={actions} />
      </div>

      {viewsReports && (
        <dl
          className={cn(
            "grid grid-cols-1 gap-3 border-t border-neutral-100 pt-4",
            usesCommission ? "sm:grid-cols-3" : "sm:grid-cols-2",
          )}
        >
          {figures.map((figure) => (
            <div key={figure.label} className="min-w-0">
              <dt className="text-caption">{figure.label}</dt>
              <dd className="lux-num text-body font-bold">
                {figure.value ?? <LuxSkeleton className="mt-1 h-4 w-12" />}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {(viewsAgenda || viewsReports) && (
        <div className="mt-auto flex gap-2">
          {viewsAgenda && (
            <Button asChild variant="secondary" size="sm" className="flex-1">
              <Link
                href={`/appointments${query}`}
                aria-label={`Ver agenda de ${professional.name}`}
              >
                <CalendarDays />
                Ver agenda
              </Link>
            </Button>
          )}
          {viewsReports && (
            <Button asChild variant="ghost" size="sm" className="flex-1">
              <Link href={`/financial${query}`} aria-label={`Financeiro de ${professional.name}`}>
                <Receipt />
                Financeiro
              </Link>
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}
