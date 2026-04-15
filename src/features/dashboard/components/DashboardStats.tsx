import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui";

interface StatCardProps {
  title: string;
  value: string;
  description?: string;
}

function StatCard({ title, value, description }: StatCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-bold">{value}</p>
        {description && (
          <p className="text-xs text-muted-foreground mt-1">{description}</p>
        )}
      </CardContent>
    </Card>
  );
}

export function DashboardStats() {
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <StatCard title="Agendamentos Hoje" value="—" />
      <StatCard title="Pacientes Ativos" value="—" />
      <StatCard title="Faturamento do Mês" value="—" />
      <StatCard title="Comissões Pendentes" value="—" />
    </div>
  );
}
