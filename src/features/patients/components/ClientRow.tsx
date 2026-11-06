"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { LuxAvatar, LuxBadge, LuxTd, LuxTr, avatarColor } from "@/shared/ui";
import { calendarDate } from "@/shared/lib/datetime";
import { formatDate } from "@/shared/lib/utils";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import type { ClientListItem } from "@/shared/types/client";

export function ClientBadges({ client }: Readonly<{ client: ClientListItem }>) {
  return (
    <>
      {client.is_vip && (
        <LuxBadge variant="primary" className="shrink-0">
          VIP
        </LuxBadge>
      )}
      {client.is_new && (
        <LuxBadge variant="info" className="shrink-0">
          Nova
        </LuxBadge>
      )}
      {!client.is_active && (
        <LuxBadge variant="danger" className="shrink-0">
          Inativo
        </LuxBadge>
      )}
    </>
  );
}

export function ClientNameLink({ client }: Readonly<{ client: ClientListItem }>) {
  return (
    <Link
      href={`/patients/${client.id}`}
      title={client.full_name}
      className="min-w-0 truncate font-medium after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      {client.full_name}
    </Link>
  );
}

export function ClientContact({ client, className }: Readonly<{ client: ClientListItem; className?: string }>) {
  return (
    <div className={className}>
      {client.phone ? (
        <p className="lux-num">{client.phone}</p>
      ) : (
        <p className="text-neutral-600">Telefone não informado</p>
      )}
      {client.email && (
        <p className="text-caption truncate" title={client.email}>
          {client.email}
        </p>
      )}
    </div>
  );
}

export function ClientRow({ client }: Readonly<{ client: ClientListItem }>) {
  const timeZone = useClinicTimezone();
  const lastVisit = client.last_visit
    ? formatDate(calendarDate(client.last_visit, timeZone))
    : "Nenhuma ainda";

  return (
    <LuxTr className="relative hover:bg-neutral-50 focus-within:bg-neutral-50">
      <LuxTd>
        <div className="flex items-center gap-3">
          <LuxAvatar name={client.full_name} color={avatarColor(client.full_name)} />
          <div className="min-w-0 max-w-44 flex-1 xl:max-w-xs">
            <div className="flex items-center gap-2">
              <ClientNameLink client={client} />
              <ClientBadges client={client} />
            </div>
            <p className="text-caption">
              {client.age !== null ? `${client.age} anos` : "Idade não informada"}
            </p>
          </div>
        </div>
      </LuxTd>
      <LuxTd>
        <ClientContact client={client} className="max-w-44 xl:max-w-xs" />
      </LuxTd>
      <LuxTd className="lux-num">{client.completed_sessions}</LuxTd>
      <LuxTd className={client.last_visit ? "lux-num font-medium" : "text-neutral-600"}>
        {lastVisit}
      </LuxTd>
      <LuxTd aria-hidden className="w-10 text-right text-neutral-400">
        <ChevronRight aria-hidden="true" className="ml-auto size-4" />
      </LuxTd>
    </LuxTr>
  );
}
