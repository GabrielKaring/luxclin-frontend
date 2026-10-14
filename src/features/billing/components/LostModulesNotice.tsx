import { AlertTriangle } from "lucide-react";
import type { PlanModule } from "@/shared/types/billing";
import { moduleList } from "../lib/format";

interface LostModulesNoticeProps {
  modules: readonly PlanModule[];
  deadline?: string | null;
}

export function LostModulesNotice({ modules, deadline }: Readonly<LostModulesNoticeProps>) {
  if (modules.length === 0) return null;

  const lost = moduleList(modules);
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
