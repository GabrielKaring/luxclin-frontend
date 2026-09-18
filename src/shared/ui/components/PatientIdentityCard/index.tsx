import type { ReactNode } from "react";
import { Cake, IdCard, Mail, Phone } from "lucide-react";
import type { Client } from "@/shared/types/client";
import { Card } from "../../primitives/card";
import { LuxAvatar, avatarColor } from "../../primitives/lux-avatar";
import { LuxBadge } from "../../primitives/lux-badge";
import { LuxSkeleton } from "../../primitives/lux-skeleton";

interface LuxPatientIdentityCardProps {
  client?: Client;
  actions?: ReactNode;
}

export function LuxPatientIdentityCard({
  client,
  actions,
}: Readonly<LuxPatientIdentityCardProps>) {
  if (!client) {
    return <IdentitySkeleton actions={actions} />;
  }

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-start gap-5">
        <LuxAvatar name={client.full_name} size="xl" color={avatarColor(client.full_name)} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h1 className="text-h1">{client.full_name}</h1>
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
            {client.email && <Meta icon={<Mail className="size-4" />} value={client.email} />}
          </div>
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </Card>
  );
}

function Meta({ icon, value }: Readonly<{ icon: ReactNode; value: string }>) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {icon}
      {value}
    </span>
  );
}

function IdentitySkeleton({ actions }: Readonly<{ actions?: ReactNode }>) {
  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-start gap-5">
        <output className="flex min-w-0 flex-1 items-start gap-5">
          <span className="sr-only">Carregando o paciente</span>
          <LuxSkeleton className="size-16 rounded-full" />
          <div className="min-w-0 flex-1 space-y-3">
            <LuxSkeleton className="h-6 w-56 max-w-full" />
            <LuxSkeleton className="h-4 w-80 max-w-full" />
          </div>
        </output>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </Card>
  );
}
