"use client";

import { useRef, useState } from "react";
import { Button, Input } from "@/shared/ui";
import { ROLE_LABELS, isOwner, type UserRole, type User } from "@/shared/types/user";
import { useUsers } from "../hooks/useUsers";
import { useMe } from "../hooks/useMe";
import { CreateUserModal, EditUserModal } from "./UserModal";
import { ConfirmDeactivateDialog } from "./ConfirmDeactivateDialog";

export function UsersTable() {
  const { data: meData } = useMe();
  const currentUserId = meData?.data.id ?? "";
  const actorIsOwner = isOwner(meData?.data.roles);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [modalMode, setModalMode] = useState<"create" | "edit" | null>(null);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<User | null>(null);

  const { data, isLoading, isError } = useUsers(debouncedSearch, page);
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
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <Input
          placeholder="Buscar por nome ou e-mail..."
          value={search}
          onChange={handleSearchChange}
          className="max-w-sm"
        />
        <Button onClick={openCreate}>Convidar Usuário</Button>
      </div>

      {/* Table */}
      <div className="rounded-md border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/50">
              <th className="px-4 py-3 text-left font-medium">Nome</th>
              <th className="px-4 py-3 text-left font-medium">E-mail</th>
              <th className="px-4 py-3 text-left font-medium">Papel</th>
              <th className="px-4 py-3 text-left font-medium">Status</th>
              <th className="px-4 py-3 text-right font-medium">Ações</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                  Carregando...
                </td>
              </tr>
            )}
            {isError && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-destructive">
                  Erro ao carregar usuários.
                </td>
              </tr>
            )}
            {!isLoading && !isError && data?.data.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                  Nenhum usuário encontrado.
                </td>
              </tr>
            )}
            {data?.data.map((user) => (
              <tr key={user.id} className="border-b last:border-0 hover:bg-muted/30">
                <td className="px-4 py-3 font-medium">{user.name}</td>
                <td className="px-4 py-3 text-muted-foreground">{user.email}</td>
                <td className="px-4 py-3">
                  {getRoleLabel(user.roles?.[0])}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge user={user} />
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openEdit(user)}
                    >
                      Editar
                    </Button>
                    {user.is_active &&
                      user.id !== currentUserId &&
                      !(isOwner(user.roles) && !actorIsOwner) && (
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => setDeactivateTarget(user)}
                        >
                          Desativar
                        </Button>
                      )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {data && data.meta.last_page > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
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

      {/* Modals */}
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

function StatusBadge({ user }: { user: User }) {
  if (user.pending_activation) {
    return (
      <span className="inline-flex items-center rounded-full bg-yellow-100 px-2.5 py-0.5 text-xs font-medium text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400">
        Aguardando Ativação
      </span>
    );
  }
  if (!user.is_active) {
    return (
      <span className="inline-flex items-center rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-800 dark:bg-red-900/30 dark:text-red-400">
        Inativo
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-800 dark:bg-green-900/30 dark:text-green-400">
      Ativo
    </span>
  );
}

function getRoleLabel(role?: string) {
  if (!role) {
    return ROLE_LABELS.professional;
  }

  if (role in ROLE_LABELS) {
    return ROLE_LABELS[role as UserRole];
  }

  return role;
}
