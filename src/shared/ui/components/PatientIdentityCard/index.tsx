import type { ReactNode } from "react";
import { Cake, CalendarDays, IdCard, Mail, Phone } from "lucide-react";
import type { Client } from "@/shared/types/client";
import { Card } from "../../primitives/card";
import { LuxAvatar, avatarColor } from "../../primitives/lux-avatar";
import { LuxBadge } from "../../primitives/lux-badge";
import { PatientMetrics, PatientSince, type PatientSummaryState } from "./PatientMetrics";

interface LuxPatientIdentityCardProps {
  client: Client;
  summary: PatientSummaryState;
  actions?: ReactNode;
}

export function LuxPatientIdentityCard({
  client,
  summary,
  actions,
}: Readonly<LuxPatientIdentityCardProps>) {
  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-start gap-5">
        <LuxAvatar name={client.full_name} size="xl" color={avatarColor(client.full_name)} />
        <div className="min-w-0 flex-1 sm:basis-64">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-h1">{client.full_name}</h1>
            {client.is_vip && <LuxBadge variant="primary">VIP</LuxBadge>}
            {!client.is_active && <LuxBadge variant="danger">Inativo</LuxBadge>}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-body-sm text-neutral-600">
            <Meta icon={<IdCard className="size-4" />} value={client.cpf ?? "CPF não informado"} />
            <Meta
              icon={<Cake className="size-4" />}
              value={client.age !== null ? `${client.age} anos` : "Idade não informada"}
            />
            <Meta
              icon={<Phone className="size-4" />}
              value={client.phone ?? "Telefone não informado"}
            />
            {client.email && (
              <Meta
                icon={<Mail className="size-4 shrink-0" />}
                value={<span className="break-all">{client.email}</span>}
              />
            )}
            <Meta
              icon={<CalendarDays className="size-4" />}
              value={<PatientSince summary={summary} />}
            />
          </div>
        </div>
        {actions && (
          <div className="flex w-full max-w-full flex-wrap items-center gap-2 sm:w-auto sm:shrink-0">
            {actions}
          </div>
        )}
      </div>

      <div className="mt-5 border-t border-neutral-100 pt-5">
        <PatientMetrics summary={summary} />
      </div>
    </Card>
  );
}

function Meta({ icon, value }: Readonly<{ icon: ReactNode; value: ReactNode }>) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {icon}
      {value}
    </span>
  );
}
