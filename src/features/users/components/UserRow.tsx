"use client";

import { Pencil } from "lucide-react";
import { Button, LuxBadge, LuxTd, LuxToggle, LuxTr } from "@/shared/ui";
import { ROLE_LABELS, isOwner, isStaffRole, type UserRole, type User } from "@/shared/types/user";

const ROLE_OUTSIDE_STAFF_REASON = "Papel fora da equipe: não pode ser alterado por aqui.";

interface UserRowProps {
  user: User;
  currentUserId: string;
  actorLoaded: boolean;
  actorIsOwner: boolean;
  busy: boolean;
  onEdit: () => void;
  onToggleActive: () => void;
}

export function UserRow({
  user,
  currentUserId,
  actorLoaded,
  actorIsOwner,
  busy,
  onEdit,
  onToggleActive,
}: Readonly<UserRowProps>) {
  const roleOutsideStaff = !isStaffRole(user.roles?.[0]);
  const blockReason = actorLoaded
    ? toggleBlockReason(user, currentUserId, actorIsOwner)
    : undefined;

  return (
    <LuxTr className="hover:bg-neutral-50">
      <LuxTd className="font-medium">{user.name}</LuxTd>
      <LuxTd className="text-neutral-600">{user.email}</LuxTd>
      <LuxTd>{roleLabel(user.roles?.[0])}</LuxTd>
      <LuxTd>
        <div className="flex items-center gap-2">
          <LuxToggle
            checked={user.is_active}
            disabled={busy || !actorLoaded || blockReason !== undefined}
            label={`Usuário ativo: ${user.name}`}
            onCheckedChange={onToggleActive}
          />
          {blockReason && <span className="text-caption">{blockReason}</span>}
          {user.pending_activation && <LuxBadge variant="warning">Aguardando ativação</LuxBadge>}
        </div>
      </LuxTd>
      <LuxTd className="text-right">
        <div className="flex justify-end gap-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Editar ${user.name}`}
            title={roleOutsideStaff ? ROLE_OUTSIDE_STAFF_REASON : undefined}
            disabled={busy || roleOutsideStaff}
            onClick={onEdit}
          >
            <Pencil className="size-4" />
          </Button>
        </div>
      </LuxTd>
    </LuxTr>
  );
}

function toggleBlockReason(
  user: User,
  currentUserId: string,
  actorIsOwner: boolean,
): string | undefined {
  if (user.id === currentUserId) return "Você não pode desativar a si mesmo.";
  if (!isStaffRole(user.roles?.[0])) return ROLE_OUTSIDE_STAFF_REASON;
  if (!actorIsOwner && isOwner(user.roles)) {
    return "Só o proprietário pode alterar outro proprietário.";
  }

  return undefined;
}

function roleLabel(role?: string): string {
  if (!role) return ROLE_LABELS.professional;

  return role in ROLE_LABELS ? ROLE_LABELS[role as UserRole] : role;
}
