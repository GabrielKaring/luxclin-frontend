import { LuxSkeleton, LuxStatCardSkeleton } from "@/shared/ui";

const CARDS = [0, 1, 2, 3, 4, 5, 6, 7];
const ROWS = [0, 1, 2];

export function ProfessionalPanelSkeleton() {
  return (
    <output className="block">
      <span className="sr-only">Carregando indicadores</span>
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {CARDS.map((card) => (
            <LuxStatCardSkeleton key={card} />
          ))}
        </div>
        <div>
          <LuxSkeleton className="mb-3 h-6 w-52" />
          <div className="flex flex-col gap-2">
            <LuxSkeleton className="h-4 w-16" />
            {ROWS.map((row) => (
              <LuxSkeleton key={row} className="h-[74px]" />
            ))}
          </div>
        </div>
      </div>
    </output>
  );
}
