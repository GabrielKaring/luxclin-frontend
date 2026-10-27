"use client";

import { useId } from "react";
import { MailPlus, Pencil, Trash2 } from "lucide-react";
import { useCan } from "@/shared/providers/permissions-provider";
import { Button, LuxBadge, LuxTd, LuxToggle, LuxTr } from "@/shared/ui";
import { isOwner, isStaffRole, roleLabel, type User } from "@/shared/types/user";
import { activeToggleOpensEdit } from "../lib/roles";

const ROLE_OUTSIDE_STAFF_REASON = "Papel fora da equipe: não pode ser alterado por aqui.";

export interface UserRowProps {
  user: User;
  currentUserId: string;
  actorLoaded: boolean;
  actorIsOwner: boolean;
  busy: boolean;
  onEdit: () => void;
  onToggleActive: () => void;
  onResendInvite: () => void;
  onDelete: () => void;
}

export function UserRow(props: Readonly<UserRowProps>) {
  const { user } = props;
  const item = useUserItem(props);

  return (
    <LuxTr className="hover:bg-neutral-50">
      <LuxTd>
        <div className="min-w-0 max-w-xs">
          <p className="font-medium">{user.name}</p>
          <p title={user.email} className="truncate text-neutral-600">
            {user.email}
          </p>
        </div>
      </LuxTd>
      <LuxTd>{roleLabel(user.roles?.[0])}</LuxTd>
      <LuxTd>
        <UserActiveToggle {...props} {...item} />
      </LuxTd>
      {item.canManage && (
        <LuxTd className="text-right">
          <UserActions {...props} {...item} />
        </LuxTd>
      )}
    </LuxTr>
  );
}

export function UserCard(props: Readonly<UserRowProps>) {
  const { user } = props;
  const item = useUserItem(props);

  return (
    <li className="space-y-2 px-4 py-3.5 text-body-sm">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-medium break-words">{user.name}</p>
          <p title={user.email} className="truncate text-neutral-600">
            {user.email}
          </p>
          <p className="text-caption">{roleLabel(user.roles?.[0])}</p>
        </div>
        {item.canManage && <UserActions {...props} {...item} />}
      </div>
      <UserActiveToggle {...props} {...item} />
    </li>
  );
}

interface UserItemState {
  canManage: boolean;
  blockReason: string | undefined;
  opensEdit: boolean;
  reasonId: string;
  editDisabled: boolean;
  canResendInvite: boolean;
  canDelete: boolean;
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
  const blockReason =
    canManage && actorLoaded ? toggleBlockReason(user, currentUserId, actorIsOwner) : undefined;
  const actsOnUser = canManage && actorLoaded && !blockReason;

  return {
    canManage,
    blockReason,
    opensEdit: actsOnUser && activeToggleOpensEdit(user),
    reasonId,
    editDisabled: busy || !actorLoaded || blockReason !== undefined,
    canResendInvite: actsOnUser && user.pending_activation && user.is_active,
    canDelete: actsOnUser && !user.is_active && !isOwner(user.roles),
  };
}

function UserActions({
  user,
  busy,
  onEdit,
  onResendInvite,
  onDelete,
  editDisabled,
  blockReason,
  reasonId,
  canResendInvite,
  canDelete,
}: Readonly<UserRowProps & UserItemState>) {
  return (
    <div className="flex shrink-0 justify-end gap-1">
      {canResendInvite && (
        <Button
          variant="ghost"
          size="icon"
          className="size-11"
          aria-label={`Reenviar convite para ${user.name}`}
          disabled={busy}
          onClick={onResendInvite}
        >
          <MailPlus className="size-4" />
        </Button>
      )}
      <EditUserButton
        user={user}
        disabled={editDisabled}
        describedBy={blockReason ? reasonId : undefined}
        onEdit={onEdit}
      />
      {canDelete && (
        <Button
          variant="ghost"
          size="icon"
          className="size-11 text-danger-fg hover:text-danger-fg"
          aria-label={`Excluir ${user.name}`}
          disabled={busy}
          onClick={onDelete}
        >
          <Trash2 className="size-4" />
        </Button>
      )}
    </div>
  );
}

function UserActiveToggle({
  user,
  actorLoaded,
  busy,
  onToggleActive,
  canManage,
  blockReason,
  opensEdit,
  reasonId,
}: Readonly<UserRowProps & UserItemState>) {
  return (
    <div className="flex items-center gap-2">
      <LuxToggle
        checked={user.is_active}
        disabled={!canManage || busy || !actorLoaded || blockReason !== undefined}
        label={`Usuário ativo: ${user.name}`}
        describedBy={blockReason || opensEdit ? reasonId : undefined}
        onCheckedChange={onToggleActive}
      />
      {blockReason && (
        <span id={reasonId} className="text-caption">
          {blockReason}
        </span>
      )}
      {opensEdit && (
        <span id={reasonId} className="text-caption">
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
  if (user.id === currentUserId) return "Você não pode editar nem desativar a si mesmo.";
  if (!isStaffRole(user.roles?.[0])) return ROLE_OUTSIDE_STAFF_REASON;
  if (!actorIsOwner && isOwner(user.roles)) {
    return "Só o proprietário pode alterar outro proprietário.";
  }

  return undefined;
}
