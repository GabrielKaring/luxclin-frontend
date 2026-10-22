"use client";

import { Pencil } from "lucide-react";
import { useCan } from "@/shared/providers/permissions-provider";
import { Button, LuxBadge, LuxTd, LuxToggle, LuxTr } from "@/shared/ui";
import { isOwner, isStaffRole, roleLabel, type User } from "@/shared/types/user";

const ROLE_OUTSIDE_STAFF_REASON = "Papel fora da equipe: não pode ser alterado por aqui.";

export interface UserRowProps {
  user: User;
  currentUserId: string;
  actorLoaded: boolean;
  actorIsOwner: boolean;
  busy: boolean;
  onEdit: () => void;
  onToggleActive: () => void;
}

export function UserRow(props: Readonly<UserRowProps>) {
  const { user, onEdit } = props;
  const { canManage, roleOutsideStaff, blockReason } = useUserItem(props);

  return (
    <LuxTr className="hover:bg-neutral-50">
      <LuxTd className="font-medium">{user.name}</LuxTd>
      <LuxTd className="text-neutral-600">{user.email}</LuxTd>
      <LuxTd>{roleLabel(user.roles?.[0])}</LuxTd>
      <LuxTd>
        <UserActiveToggle {...props} canManage={canManage} blockReason={blockReason} />
      </LuxTd>
      {canManage && (
        <LuxTd className="text-right">
          <div className="flex justify-end gap-1">
            <EditUserButton user={user} disabled={props.busy || roleOutsideStaff} onEdit={onEdit} />
          </div>
        </LuxTd>
      )}
    </LuxTr>
  );
}

export function UserCard(props: Readonly<UserRowProps>) {
  const { user, onEdit } = props;
  const { canManage, roleOutsideStaff, blockReason } = useUserItem(props);

  return (
    <li className="space-y-2 px-4 py-3.5 text-body-sm">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{user.name}</p>
          <p title={user.email} className="truncate text-neutral-600">
            {user.email}
          </p>
          <p className="text-caption">{roleLabel(user.roles?.[0])}</p>
        </div>
        {canManage && (
          <EditUserButton user={user} disabled={props.busy || roleOutsideStaff} onEdit={onEdit} />
        )}
      </div>
      <UserActiveToggle {...props} canManage={canManage} blockReason={blockReason} />
    </li>
  );
}

function useUserItem({ user, currentUserId, actorLoaded, actorIsOwner }: Readonly<UserRowProps>) {
  const canManage = useCan("users.manage");
  const roleOutsideStaff = !isStaffRole(user.roles?.[0]);
  const blockReason =
    canManage && actorLoaded ? toggleBlockReason(user, currentUserId, actorIsOwner) : undefined;

  return { canManage, roleOutsideStaff, blockReason };
}

function UserActiveToggle({
  user,
  actorLoaded,
  busy,
  onToggleActive,
  canManage,
  blockReason,
}: Readonly<UserRowProps & { canManage: boolean; blockReason: string | undefined }>) {
  return (
    <div className="flex items-center gap-2">
      <LuxToggle
        checked={user.is_active}
        disabled={!canManage || busy || !actorLoaded || blockReason !== undefined}
        label={`Usuário ativo: ${user.name}`}
        onCheckedChange={onToggleActive}
      />
      {blockReason && <span className="text-caption">{blockReason}</span>}
      {user.pending_activation && <LuxBadge variant="warning">Aguardando ativação</LuxBadge>}
    </div>
  );
}

function EditUserButton({
  user,
  disabled,
  onEdit,
}: Readonly<{ user: User; disabled: boolean; onEdit: () => void }>) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={`Editar ${user.name}`}
      disabled={disabled}
      onClick={onEdit}
    >
      <Pencil className="size-4" />
    </Button>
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
