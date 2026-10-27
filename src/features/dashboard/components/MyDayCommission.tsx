import { Card } from "@/shared/ui";
import { commissionTodayLabel } from "../lib/header";

interface MyDayCommissionProps {
  amount: number;
}

export function MyDayCommission({ amount }: Readonly<MyDayCommissionProps>) {
  return (
    <Card className="px-5 py-4">
      <p className="text-h3 lux-num">{commissionTodayLabel(amount)}</p>
    </Card>
  );
}
