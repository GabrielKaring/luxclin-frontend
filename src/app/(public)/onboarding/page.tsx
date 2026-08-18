import { redirect } from "next/navigation";
import { LogOut, Mail } from "lucide-react";
import { Button, LuxEmptyState, LuxLoadFailed } from "@/shared/ui";
import { getCurrentUserResult } from "@/shared/lib/get-current-user";
import { signOutAction } from "@/features/auth/actions";
import { OnboardingEntry } from "@/features/onboarding/components/OnboardingEntry";
import { OnboardingFlow } from "@/features/onboarding/components/OnboardingFlow";
import { OnboardingShell } from "@/features/onboarding/components/OnboardingShell";

interface OnboardingPageProps {
  searchParams: Promise<{ token?: string | string[] }>;
}

export default async function OnboardingPage({
  searchParams,
}: Readonly<OnboardingPageProps>) {
  const { token: rawToken } = await searchParams;
  const token = Array.isArray(rawToken) ? rawToken[0] : rawToken;
  const session = await getCurrentUserResult();

  if (session.status === "ok") {
    if (session.user.onboardingCompleted) {
      redirect("/dashboard");
    }

    if (token) {
      redirect("/onboarding");
    }

    return (
      <OnboardingShell
        footer={
          <form action={signOutAction}>
            <Button type="submit" variant="ghost" size="sm">
              <LogOut className="size-4" />
              Sair
            </Button>
          </form>
        }
      >
        <OnboardingFlow step={session.user.onboardingStep} cnpj={session.user.clinicDocument} />
      </OnboardingShell>
    );
  }

  if (session.status === "unidentified") {
    if (token) {
      return (
        <OnboardingShell>
          <OnboardingEntry token={token} />
        </OnboardingShell>
      );
    }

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

  const retryHref = token ? `/onboarding?token=${encodeURIComponent(token)}` : "/onboarding";

  return (
    <OnboardingShell>
      <LuxLoadFailed
        title="Não foi possível verificar seu cadastro"
        message="O servidor não respondeu. Tente de novo em alguns instantes."
        action={
          <Button asChild>
            <a href={retryHref}>Tentar novamente</a>
          </Button>
        }
      />
    </OnboardingShell>
  );
}
