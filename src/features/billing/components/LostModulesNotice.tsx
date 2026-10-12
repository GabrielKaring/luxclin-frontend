import { AlertTriangle } from "lucide-react";
import { MODULE_LABELS } from "@/shared/lib/billing/labels";
import type { PlanModule } from "@/shared/types/billing";

const MODULE_LIST = new Intl.ListFormat("pt-BR", { style: "long", type: "conjunction" });

interface LostModulesNoticeProps {
  modules: readonly PlanModule[];
  deadline?: string | null;
}

export function LostModulesNotice({ modules, deadline }: Readonly<LostModulesNoticeProps>) {
  if (modules.length === 0) return null;

  const lost = MODULE_LIST.format(modules.map((module) => MODULE_LABELS[module]));
  const until = deadline ? ` até ${deadline}` : " antes da troca";

  return (
    <div
      role="note"
      className="text-body-sm flex items-start gap-3 rounded-md border border-warning-border bg-warning-bg p-4 text-warning-fg"
    >
      <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
      <p>
        <span className="font-semibold">Com a troca, a clínica deixa de ter {lost}.</span>{" "}
        {`Exporte os dados desses módulos${until}.`}
      </p>
    </div>
  );
}
