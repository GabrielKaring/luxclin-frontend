"use client";

import { useRef, useState } from "react";
import { SearchX, Users } from "lucide-react";
import { useHydrated } from "@/shared/hooks/useHydrated";
import {
  Button,
  Input,
  LuxEmptyState,
  LuxLoadFailed,
  LuxRetryButton,
  LuxTable,
  LuxTableSkeleton,
  LuxTd,
  LuxTh,
  LuxTr,
} from "@/shared/ui";
import { isOwner, type User } from "@/shared/types/user";
import { useUsers } from "../hooks/useUsers";
import { useMe } from "../hooks/useMe";
import { CreateUserModal, EditUserModal } from "./UserModal";
import { ConfirmDeactivateDialog } from "./ConfirmDeactivateDialog";
import { UserRow } from "./UserRow";

const COLUMNS = ["Nome", "E-mail", "Papel", "Status", "Ações"];

export function UsersTable() {
  const hydrated = useHydrated();
  const { data: meData } = useMe();
  const currentUserId = meData?.data.id ?? "";
  const actorIsOwner = isOwner(meData?.data.roles);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [modalMode, setModalMode] = useState<"create" | "edit" | null>(null);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<User | null>(null);

  const { data, isLoading, isError, isFetching, refetch } = useUsers(debouncedSearch, page);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  function handleSearchChange(e: React.ChangeEvent<HTMLInputElement>) {
    const value = e.target.value;
    setSearch(value);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setDebouncedSearch(value);
      setPage(1);
    }, 400);
  }

  function clearSearch() {
    clearTimeout(debounceRef.current);
    setSearch("");
    setDebouncedSearch("");
    setPage(1);
  }

  function openCreate() {
    setSelectedUser(null);
    setModalMode("create");
  }

  function openEdit(user: User) {
    setSelectedUser(user);
    setModalMode("edit");
  }

  function closeModal() {
    setModalMode(null);
    setSelectedUser(null);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <Input
          placeholder="Buscar por nome ou e-mail..."
          value={search}
          onChange={handleSearchChange}
          className="max-w-sm"
        />
        <Button disabled={!hydrated} onClick={openCreate}>
          Convidar Usuário
        </Button>
      </div>

      <LuxTable label="Usuários da clínica">
        <thead>
          <tr>
            {COLUMNS.map((column, index) => (
              <LuxTh
                key={column}
                className={index === COLUMNS.length - 1 ? "text-right" : undefined}
              >
                {column}
              </LuxTh>
            ))}
          </tr>
        </thead>
        <tbody>
          {isLoading && <LuxTableSkeleton label="Carregando usuários" columns={COLUMNS.length} />}

          {isError && (
            <LuxTr>
              <LuxTd colSpan={COLUMNS.length} className="p-0">
                <LuxLoadFailed
                  title="Não foi possível carregar os usuários"
                  action={<LuxRetryButton isFetching={isFetching} onRetry={refetch} />}
                />
              </LuxTd>
            </LuxTr>
          )}

          {!isLoading && !isError && data?.data.length === 0 && (
            <LuxTr>
              <LuxTd colSpan={COLUMNS.length} className="p-0">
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
                    action={<Button onClick={openCreate}>Convidar Usuário</Button>}
                  />
                )}
              </LuxTd>
            </LuxTr>
          )}

          {data?.data.map((user) => (
            <UserRow
              key={user.id}
              user={user}
              currentUserId={currentUserId}
              actorIsOwner={actorIsOwner}
              onEdit={() => openEdit(user)}
              onDeactivate={() => setDeactivateTarget(user)}
            />
          ))}
        </tbody>
      </LuxTable>

      {data && data.meta.last_page > 1 && (
        <div className="flex items-center justify-between text-sm text-neutral-600">
          <span>
            Página {data.meta.current_page} de {data.meta.last_page} —{" "}
            {data.meta.total} usuários
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Anterior
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= data.meta.last_page}
              onClick={() => setPage((p) => p + 1)}
            >
              Próxima
            </Button>
          </div>
        </div>
      )}

      {modalMode === "create" && <CreateUserModal onClose={closeModal} />}
      {modalMode === "edit" && selectedUser && (
        <EditUserModal user={selectedUser} onClose={closeModal} />
      )}
      {deactivateTarget && (
        <ConfirmDeactivateDialog
          user={deactivateTarget}
          onClose={() => setDeactivateTarget(null)}
        />
      )}
    </div>
  );
}

