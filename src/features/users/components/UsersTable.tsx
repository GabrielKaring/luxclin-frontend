"use client";

import { useState } from "react";
import { Users } from "lucide-react";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { cn } from "@/shared/lib/utils";
import {
  Button,
  CARD_FRAME,
  Input,
  LuxEmptyState,
  LuxLoadFailed,
  LuxPagination,
  LuxRetryButton,
  LuxTable,
  LuxTableSkeleton,
  LuxTd,
  LuxTh,
  LuxTr,
} from "@/shared/ui";
import { useSearchFilter } from "@/shared/hooks/useSearchFilter";
import { useCan } from "@/shared/providers/permissions-provider";
import { isOwner, type User } from "@/shared/types/user";
import { useUserActions } from "../hooks/useUserActions";
import { useUsers } from "../hooks/useUsers";
import { useMe } from "@/shared/hooks/useMe";
import { ConfirmDeactivateUserDialog } from "./ConfirmDeactivateUserDialog";
import { ConfirmDeleteUserDialog } from "./ConfirmDeleteUserDialog";
import { CreateUserModal } from "./CreateUserModal";
import { EditUserModal } from "./EditUserModal";
import { UserCard, UserRow, type UserRowProps } from "./UserRow";

const READ_COLUMNS = ["Usuário", "Papel", "Ativo"];

const MANAGE_COLUMNS = [...READ_COLUMNS, "Ações"];

export function UsersTable() {
  const hydrated = useHydrated();
  const canManage = useCan("users.manage");
  const columns = canManage ? MANAGE_COLUMNS : READ_COLUMNS;
  const { data: meData } = useMe();
  const currentUserId = meData?.data.id ?? "";
  const actorIsOwner = isOwner(meData?.data.roles);
  const { search, setSearch, debouncedSearch, page, setPage, clearSearch } =
    useSearchFilter();
  const [modalMode, setModalMode] = useState<"create" | "edit" | null>(null);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [editActive, setEditActive] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);

  const { data, isLoading, isError, isFetching, refetch } = useUsers(debouncedSearch, page);
  const actions = useUserActions(openEdit);

  function openCreate() {
    setSelectedUser(null);
    setModalMode("create");
  }

  function openEdit(user: User, isActive = user.is_active) {
    setSelectedUser(user);
    setEditActive(isActive);
    setModalMode("edit");
  }

  function closeModal() {
    setModalMode(null);
    setSelectedUser(null);
  }

  const users = isError ? [] : (data?.data ?? []);
  const hasUsers = users.length > 0;
  const itemProps = (user: User): UserRowProps => ({
    user,
    currentUserId,
    actorLoaded: !!meData,
    actorIsOwner,
    busy: actions.isBusy(user),
    onEdit: () => openEdit(user),
    onToggleActive: () => actions.toggleActive(user),
    onResendInvite: () => actions.resend(user),
    onDelete: () => setDeleteTarget(user),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Input
          placeholder="Buscar por nome ou e-mail..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-sm"
        />
        {canManage && (
          <Button disabled={!hydrated} onClick={openCreate}>
            Convidar usuário
          </Button>
        )}
      </div>

      {hasUsers && (
        <ul
          aria-label="Usuários da clínica"
          className={cn(CARD_FRAME, "divide-y divide-neutral-100 xl:hidden")}
        >
          {users.map((user) => (
            <UserCard key={user.id} {...itemProps(user)} />
          ))}
        </ul>
      )}

      <div className={cn(hasUsers && "hidden xl:block")}>
        <LuxTable label="Usuários da clínica">
          <thead className="hidden xl:table-header-group">
            <tr>
              {columns.map((column, index) => (
                <LuxTh
                  key={column}
                  className={canManage && index === columns.length - 1 ? "text-right" : undefined}
                >
                  {column}
                </LuxTh>
              ))}
            </tr>
          </thead>
          <tbody>
            {isLoading && <LuxTableSkeleton label="Carregando usuários" columns={columns.length} />}

            {isError && (
              <LuxTr>
                <LuxTd colSpan={columns.length} className="p-0">
                  <LuxLoadFailed
                    title="Não foi possível carregar os usuários"
                    action={<LuxRetryButton isFetching={isFetching} onRetry={refetch} />}
                  />
                </LuxTd>
              </LuxTr>
            )}

            {!isLoading && !isError && data?.data.length === 0 && (
              <LuxTr>
                <LuxTd colSpan={columns.length} className="p-0">
                  {debouncedSearch ? (
                    <LuxEmptyState
                      variant="no-results"
                      title="Nenhum usuário encontrado"
                      message={`Nenhum usuário corresponde a “${debouncedSearch}”.`}
                      onClearSearch={clearSearch}
                    />
                  ) : (
                    <LuxEmptyState
                      variant="first-use"
                      icon={<Users />}
                      title={
                        canManage
                          ? "Convide a equipe e cada pessoa entra com o próprio acesso"
                          : "A clínica ainda não tem usuários cadastrados"
                      }
                      message="O que cada um faz no sistema fica registrado no nome de quem fez."
                      action={
                        canManage ? (
                          <Button onClick={openCreate}>Convidar usuário</Button>
                        ) : undefined
                      }
                    />
                  )}
                </LuxTd>
              </LuxTr>
            )}

            {users.map((user) => (
              <UserRow key={user.id} {...itemProps(user)} />
            ))}
          </tbody>
        </LuxTable>
      </div>

      {!isError && data && data.data.length > 0 && (
        <LuxPagination
          page={data.meta.current_page}
          lastPage={data.meta.last_page}
          perPage={data.meta.per_page}
          total={data.meta.total}
          itemLabel="usuários"
          busy={isFetching}
          onPageChange={setPage}
        />
      )}

      {modalMode === "create" && <CreateUserModal onClose={closeModal} />}
      {modalMode === "edit" && selectedUser && (
        <EditUserModal user={selectedUser} isActive={editActive} onClose={closeModal} />
      )}
      {deleteTarget && (
        <ConfirmDeleteUserDialog user={deleteTarget} onClose={() => setDeleteTarget(null)} />
      )}
      {actions.deactivateTarget && (
        <ConfirmDeactivateUserDialog
          user={actions.deactivateTarget}
          pending={actions.isBusy(actions.deactivateTarget)}
          onConfirm={actions.confirmDeactivate}
          onClose={actions.cancelDeactivate}
        />
      )}
    </div>
  );
}

