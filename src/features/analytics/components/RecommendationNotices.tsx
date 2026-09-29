import { Info, ShieldAlert, TriangleAlert } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { LuxBadge } from "@/shared/ui";

const TONES = {
  info: "border-info-border bg-info-bg text-info-fg",
  neutral: "border-neutral-200 bg-neutral-50 text-neutral-700",
} as const;

interface NoteProps {
  tone: keyof typeof TONES;
  icon: React.ReactNode;
  children: React.ReactNode;
}

function Note({ tone, icon, children }: Readonly<NoteProps>) {
  return (
    <div role="note" className={cn("flex items-start gap-2.5 rounded-md border p-3", TONES[tone])}>
      <span aria-hidden className="mt-0.5 shrink-0">
        {icon}
      </span>
      <div className="text-body-sm">{children}</div>
    </div>
  );
}

export function LowConfidenceNotice() {
  return (
    <div role="note" className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <LuxBadge variant="warning" className="gap-1">
        <TriangleAlert aria-hidden className="size-3" />
        Baixa confiança
      </LuxBadge>
      <p className="text-body-sm text-neutral-600">
        Poucos casos nesta clínica: resultado baseado no conjunto geral
      </p>
    </div>
  );
}

interface AgeNoticeProps {
  missingAge: boolean;
  belowMinimumAge: boolean;
}

export function AgeNotice({ missingAge, belowMinimumAge }: Readonly<AgeNoticeProps>) {
  if (belowMinimumAge) {
    return (
      <Note tone="info" icon={<Info className="size-4" />}>
        <p>Paciente abaixo da idade mínima para recomendações</p>
      </Note>
    );
  }

  if (missingAge) {
    return (
      <Note tone="info" icon={<Info className="size-4" />}>
        <p>Paciente sem data de nascimento: sugestões baseadas no conjunto geral da clínica</p>
      </Note>
    );
  }

  return null;
}

export function ClinicalNotice() {
  return (
    <Note tone="neutral" icon={<ShieldAlert className="size-4" />}>
      <p>Sugestão comercial baseada no histórico da clínica. Não substitui avaliação clínica.</p>
    </Note>
  );
}
