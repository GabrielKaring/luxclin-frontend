import { AlertTriangle } from "lucide-react";
import { BusinessHoursSection } from "@/features/clinic-settings/components/BusinessHoursSection";
import { UsersTable } from "@/features/users/components/UsersTable";
import { getCurrentUserResult } from "@/shared/lib/get-current-user";
import { hasPrivilegedRole } from "@/shared/types/user";
import { LuxAccessDenied, LuxEmptyState } from "@/shared/ui";

export default async function ConfiguracoesPage() {
  const result = await getCurrentUserResult();
  const canManage = result.status === "ok" && hasPrivilegedRole(result.user.roles);

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Configurações</h1>
        <p className="text-muted-foreground">Gerencie a equipe e os acessos da clínica.</p>
      </div>

      {result.status === "unavailable" ? (
        <LuxEmptyState
          icon={<AlertTriangle className="size-6" />}
          title="Não foi possível carregar seu acesso"
          message="Falhou a leitura do seu perfil, então não sabemos o que liberar. Recarregue a página em alguns instantes."
        />
      ) : canManage ? (
        <>
          <BusinessHoursSection />

          <section className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold">Gestão de Usuários</h2>
              <p className="text-sm text-muted-foreground">
                Convide, edite e desative colaboradores da clínica.
              </p>
            </div>
            <UsersTable />
          </section>
        </>
      ) : (
        <LuxAccessDenied message="Seu perfil não tem acesso às configurações da clínica. Fale com um administrador se precisar dele." />
      )}
    </div>
  );
}
