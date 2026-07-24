import { BusinessHoursSection } from "@/features/clinic-settings/components/BusinessHoursSection";
import { UsersTable } from "@/features/users/components/UsersTable";
import { serverApi } from "@/shared/api/server";
import { hasPrivilegedRole } from "@/shared/types/user";

interface MeResponse {
  data: { roles?: string[] };
}

export default async function ConfiguracoesPage() {
  let canManage = false;
  try {
    const res = await serverApi("api/v1/me");
    if (res.ok) {
      const { data }: MeResponse = await res.json();
      canManage = hasPrivilegedRole(data.roles);
    }
  } catch {
    // O middleware já trata o redirecionamento quando não há sessão válida.
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Configurações</h1>
        <p className="text-muted-foreground">Gerencie a equipe e os acessos da clínica.</p>
      </div>

      <BusinessHoursSection canManage={canManage} />

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Gestão de Usuários</h2>
          <p className="text-sm text-muted-foreground">
            Convide, edite e desative colaboradores da clínica.
          </p>
        </div>
        <UsersTable />
      </section>
    </div>
  );
}
