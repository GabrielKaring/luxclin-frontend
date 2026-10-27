import { formatCurrency } from "@/shared/lib/utils";
import { Card, LuxSkeleton } from "@/shared/ui";

const FRAME = "px-5 py-4";

interface MyDayCommissionProps {
  amount: number;
}

export function MyDayCommission({ amount }: Readonly<MyDayCommissionProps>) {
  return (
    <Card className={FRAME}>
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="lux-num text-stat">{formatCurrency(amount)}</span>{" "}
        <span className="text-h3">em comissão hoje</span>
      </p>
    </Card>
  );
}

export function MyDayCommissionSkeleton() {
  return (
    <Card aria-hidden className={FRAME}>
      <div className="text-stat">
        <LuxSkeleton className="h-lh w-40 max-w-full" />
      </div>
    </Card>
  );
}
