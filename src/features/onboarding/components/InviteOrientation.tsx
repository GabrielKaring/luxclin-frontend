import { Mail } from "lucide-react";
import { LuxEmptyState } from "@/shared/ui";
import { OnboardingShell } from "./OnboardingShell";

export function InviteOrientation() {
  return (
    <OnboardingShell>
      <LuxEmptyState
        icon={<Mail className="size-6" />}
        title="Abra o link que enviamos por e-mail"
        message="O cadastro da clínica começa pelo convite enviado para o e-mail da compra. Sem esse link, não há por onde continuar aqui."
      />
    </OnboardingShell>
  );
}
