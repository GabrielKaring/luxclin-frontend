import { UsuariosTable } from "@/features/usuarios/components/UsuariosTable";

export default function ConfiguracoesPage() {
  return (
    <div className="container mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Configurações</h1>
        <p className="text-muted-foreground">Gerencie a equipe e os acessos da clínica.</p>
      </div>

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Gestão de Usuários</h2>
          <p className="text-sm text-muted-foreground">
            Convide, edite e desative colaboradores da clínica.
          </p>
        </div>
        <UsuariosTable />
      </section>
    </div>
  );
}
