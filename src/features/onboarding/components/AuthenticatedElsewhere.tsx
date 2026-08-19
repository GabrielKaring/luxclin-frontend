import { Mail } from "lucide-react";
import { LuxEmptyState } from "@/shared/ui";
import { OnboardingShell } from "./OnboardingShell";
import { SignOutButton, type SignOutAction } from "./SignOutButton";

export function AuthenticatedElsewhere({
  onSignOut,
}: Readonly<{ onSignOut: SignOutAction }>) {
  return (
    <OnboardingShell footer={<SignOutButton onSignOut={onSignOut} />}>
      <LuxEmptyState
        icon={<Mail className="size-6" />}
        title="Você já está conectado a outra clínica"
        message="Este convite é de um cadastro diferente do que está aberto neste navegador. Saia desta conta e abra o link do e-mail de novo."
      />
    </OnboardingShell>
  );
}
