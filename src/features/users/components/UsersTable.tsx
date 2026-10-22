"use client";

import { useState } from "react";
import { SearchX, Users } from "lucide-react";
import { toast } from "sonner";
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
import { isOwner, toStaffRole, type User } from "@/shared/types/user";
import { useUpdateUser, useUsers } from "../hooks/useUsers";
import { activeToggleOpensEdit } from "../lib/roles";
import { useMe } from "@/shared/hooks/useMe";
import { CreateUserModal } from "./CreateUserModal";
import { EditUserModal } from "./EditUserModal";
import { UserCard, UserRow, type UserRowProps } from "./UserRow";

const READ_COLUMNS = ["Nome", "E-mail", "Papel", "Ativo"];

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
  const [togglingIds, setTogglingIds] = useState<string[]>([]);

  const { data, isLoading, isError, isFetching, refetch } = useUsers(debouncedSearch, page);
  const updateUser = useUpdateUser();

  async function toggleActive(user: User) {
    const activating = !user.is_active;
    if (activeToggleOpensEdit(user)) {
      openEdit(user, activating);
      return;
    }
    setTogglingIds((ids) => [...ids, user.id]);

    try {
      await updateUser.mutateAsync({
        id: user.id,
        data: {
          name: user.name,
          role: toStaffRole(user.roles[0]),
          is_active: activating,
        },
      });
      toast.success(`${user.name} foi ${activating ? "reativado" : "desativado"}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao atualizar usuário.");
    } finally {
      setTogglingIds((ids) => ids.filter((id) => id !== user.id));
    }
  }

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
    busy: togglingIds.includes(user.id),
    onEdit: () => openEdit(user),
    onToggleActive: () => toggleActive(user),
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
          className={cn(CARD_FRAME, "divide-y divide-neutral-100 md:hidden")}
        >
          {users.map((user) => (
            <UserCard key={user.id} {...itemProps(user)} />
          ))}
        </ul>
      )}

      <div className={cn(hasUsers && "hidden md:block")}>
        <LuxTable label="Usuários da clínica">
          <thead className="hidden md:table-header-group">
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
                      icon={<SearchX className="size-6" />}
                      title="Nenhum usuário encontrado"
                      message={`Nenhum usuário corresponde a “${debouncedSearch}”.`}
                      action={
                        <Button variant="outline" onClick={clearSearch}>
                          Limpar busca
                        </Button>
                      }
                    />
                  ) : (
                    <LuxEmptyState
                      icon={<Users className="size-6" />}
                      title="Nenhum usuário cadastrado"
                      message="Convide a equipe para que cada pessoa entre com o próprio acesso e o registro do que faz."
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
    </div>
  );
}

