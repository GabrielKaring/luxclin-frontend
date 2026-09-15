"use client";

import { Button, LuxBadge, LuxTd, LuxTr } from "@/shared/ui";
import { ROLE_LABELS, isOwner, type UserRole, type User } from "@/shared/types/user";

interface UserRowProps {
  user: User;
  currentUserId: string;
  actorIsOwner: boolean;
  onEdit: () => void;
  onDeactivate: () => void;
}

export function UserRow({
  user,
  currentUserId,
  actorIsOwner,
  onEdit,
  onDeactivate,
}: Readonly<UserRowProps>) {
  return (
    <LuxTr className="hover:bg-neutral-50">
      <LuxTd className="font-medium">{user.name}</LuxTd>
      <LuxTd className="text-neutral-600">{user.email}</LuxTd>
      <LuxTd>{roleLabel(user.roles?.[0])}</LuxTd>
      <LuxTd>
        <StatusBadge user={user} />
      </LuxTd>
      <LuxTd className="text-right">
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onEdit}>
            Editar
          </Button>
          {canDeactivate(user, currentUserId, actorIsOwner) && (
            <Button variant="destructive" size="sm" onClick={onDeactivate}>
              Desativar
            </Button>
          )}
        </div>
      </LuxTd>
    </LuxTr>
  );
}

function canDeactivate(user: User, currentUserId: string, actorIsOwner: boolean): boolean {
  if (!user.is_active || user.id === currentUserId) return false;

  return actorIsOwner || !isOwner(user.roles);
}

function StatusBadge({ user }: Readonly<{ user: User }>) {
  if (user.pending_activation) return <LuxBadge variant="warning">Aguardando Ativação</LuxBadge>;
  if (!user.is_active) return <LuxBadge variant="danger">Inativo</LuxBadge>;

  return <LuxBadge variant="success">Ativo</LuxBadge>;
}

function roleLabel(role?: string): string {
  if (!role) return ROLE_LABELS.professional;

  return role in ROLE_LABELS ? ROLE_LABELS[role as UserRole] : role;
}
