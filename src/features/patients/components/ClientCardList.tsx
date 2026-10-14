import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { CARD_FRAME, LuxAvatar, avatarColor } from "@/shared/ui";
import { cn } from "@/shared/lib/utils";
import type { ClientListItem } from "@/shared/types/client";
import { ClientBadges } from "./ClientRow";

function ClientCard({ client }: Readonly<{ client: ClientListItem }>) {
  return (
    <li className="relative flex items-center gap-3 px-4 py-3.5 hover:bg-neutral-50 focus-within:bg-neutral-50">
      <LuxAvatar name={client.full_name} color={avatarColor(client.full_name)} />
      <div className="min-w-0 flex-1 text-body-sm">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Link
            href={`/patients/${client.id}`}
            className="min-w-0 truncate font-medium after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            {client.full_name}
          </Link>
          <ClientBadges client={client} />
        </div>
        {client.phone ? (
          <p className="lux-num mt-0.5">{client.phone}</p>
        ) : (
          <p className="mt-0.5 text-neutral-600">Telefone não informado</p>
        )}
        {client.email && <p className="text-caption truncate">{client.email}</p>}
      </div>
      <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-neutral-400" />
    </li>
  );
}

export function ClientCardList({ clients }: Readonly<{ clients: ClientListItem[] }>) {
  return (
    <ul aria-label="Pacientes" className={cn(CARD_FRAME, "divide-y divide-neutral-100 md:hidden")}>
      {clients.map((client) => (
        <ClientCard key={client.id} client={client} />
      ))}
    </ul>
  );
}
