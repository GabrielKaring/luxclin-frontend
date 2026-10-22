"use client";

import { useId } from "react";
import { Pencil } from "lucide-react";
import { useCan } from "@/shared/providers/permissions-provider";
import { Button, LuxBadge, LuxTd, LuxToggle, LuxTr } from "@/shared/ui";
import { isOwner, isStaffRole, roleLabel, type User } from "@/shared/types/user";
import { activeToggleOpensEdit, ownerEditBlocked } from "../lib/roles";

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
  const item = useUserItem(props);

  return (
    <LuxTr className="hover:bg-neutral-50">
      <LuxTd className="font-medium">{user.name}</LuxTd>
      <LuxTd className="text-neutral-600">{user.email}</LuxTd>
      <LuxTd>{roleLabel(user.roles?.[0])}</LuxTd>
      <LuxTd>
        <UserActiveToggle {...props} {...item} />
      </LuxTd>
      {item.canManage && (
        <LuxTd className="text-right">
          <div className="flex justify-end gap-1">
            <EditUserButton
              user={user}
              disabled={item.editDisabled}
              describedBy={item.editBlocked ? item.reasonId : undefined}
              onEdit={onEdit}
            />
          </div>
        </LuxTd>
      )}
    </LuxTr>
  );
}

export function UserCard(props: Readonly<UserRowProps>) {
  const { user, onEdit } = props;
  const item = useUserItem(props);

  return (
    <li className="space-y-2 px-4 py-3.5 text-body-sm">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{user.name}</p>
          <p className="truncate text-neutral-600">{user.email}</p>
          <p className="text-caption">{roleLabel(user.roles?.[0])}</p>
        </div>
        {item.canManage && (
          <EditUserButton
            user={user}
            disabled={item.editDisabled}
            describedBy={item.editBlocked ? item.reasonId : undefined}
            onEdit={onEdit}
          />
        )}
      </div>
      <UserActiveToggle {...props} {...item} />
    </li>
  );
}

interface UserItemState {
  canManage: boolean;
  blockReason: string | undefined;
  reasonId: string;
  editBlocked: boolean;
  editDisabled: boolean;
}

function useUserItem({
  user,
  currentUserId,
  actorLoaded,
  actorIsOwner,
  busy,
}: Readonly<UserRowProps>): UserItemState {
  const canManage = useCan("users.manage");
  const reasonId = useId();
  const roleOutsideStaff = !isStaffRole(user.roles?.[0]);
  const editBlocked = ownerEditBlocked(user, actorLoaded, actorIsOwner);
  const blockReason =
    canManage && actorLoaded ? toggleBlockReason(user, currentUserId, actorIsOwner) : undefined;

  return {
    canManage,
    blockReason,
    reasonId,
    editBlocked,
    editDisabled: busy || roleOutsideStaff || editBlocked,
  };
}

function UserActiveToggle({
  user,
  actorLoaded,
  busy,
  onToggleActive,
  canManage,
  blockReason,
  reasonId,
}: Readonly<UserRowProps & UserItemState>) {
  const opensEdit = canManage && !blockReason && activeToggleOpensEdit(user);

  return (
    <div className="flex items-center gap-2">
      <LuxToggle
        checked={user.is_active}
        disabled={!canManage || busy || !actorLoaded || blockReason !== undefined}
        label={`Usuário ativo: ${user.name}`}
        onCheckedChange={onToggleActive}
      />
      {blockReason && (
        <span id={reasonId} className="text-caption">
          {blockReason}
        </span>
      )}
      {opensEdit && (
        <span className="text-caption">
          Sem perfil profissional: a chave abre a edição para informar a função.
        </span>
      )}
      {user.pending_activation && <LuxBadge variant="warning">Aguardando ativação</LuxBadge>}
    </div>
  );
}

function EditUserButton({
  user,
  disabled,
  describedBy,
  onEdit,
}: Readonly<{ user: User; disabled: boolean; describedBy?: string; onEdit: () => void }>) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={`Editar ${user.name}`}
      aria-describedby={describedBy}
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
