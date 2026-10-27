import { Card, LuxEmptyState } from "@/shared/ui";
import { completedTodayLabel } from "../lib/header";

interface MyDayAllClearProps {
  completed: number;
  commission: number | null;
}

export function MyDayAllClear({ completed, commission }: Readonly<MyDayAllClearProps>) {
  return (
    <Card>
      <LuxEmptyState
        variant="all-clear"
        title="Todos os atendimentos de hoje estão finalizados"
        stat={{ value: completed, label: completedTodayLabel(completed, commission) }}
      />
    </Card>
  );
}
