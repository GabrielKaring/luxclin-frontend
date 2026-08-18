import { redirect } from "next/navigation";
import { LogOut, Mail } from "lucide-react";
import { Button, LuxEmptyState, LuxLoadFailed } from "@/shared/ui";
import { getCurrentUserResult } from "@/shared/lib/get-current-user";
import { getSession } from "@/shared/lib/get-session";
import { ONBOARDING_ROUTE } from "@/shared/lib/routes";
import { signOutAction } from "@/features/auth/actions";
import { OnboardingEntry } from "@/features/onboarding/components/OnboardingEntry";
import { OnboardingFlow } from "@/features/onboarding/components/OnboardingFlow";
import { OnboardingShell } from "@/features/onboarding/components/OnboardingShell";

interface OnboardingPageProps {
  searchParams: Promise<{ token?: string | string[] }>;
}

function SignOutButton() {
  return (
    <form action={signOutAction}>
      <Button type="submit" variant="ghost" size="sm">
        <LogOut className="size-4" />
        Sair
      </Button>
    </form>
  );
}

export default async function OnboardingPage({
  searchParams,
}: Readonly<OnboardingPageProps>) {
  const { token: rawToken } = await searchParams;
  const token = Array.isArray(rawToken) ? rawToken[0] : rawToken;
  const session = await getCurrentUserResult();

  if (session.status === "ok") {
    if (session.user.onboardingCompleted) {
      if (token) {
        return (
          <OnboardingShell footer={<SignOutButton />}>
            <LuxEmptyState
              icon={<Mail className="size-6" />}
              title="Você já está conectado a outra clínica"
              message="Este convite é de um cadastro diferente do que está aberto neste navegador. Saia desta conta e abra o link do e-mail de novo."
            />
          </OnboardingShell>
        );
      }

      redirect("/dashboard");
    }

    if (token) {
      redirect(ONBOARDING_ROUTE);
    }

    return (
      <OnboardingShell footer={<SignOutButton />}>
        <OnboardingFlow step={session.user.onboardingStep} cnpj={session.user.clinicDocument} />
      </OnboardingShell>
    );
  }

  if (session.status === "unidentified") {
    const { refreshToken } = await getSession();

    if (refreshToken) {
      const back = token
        ? `${ONBOARDING_ROUTE}?token=${encodeURIComponent(token)}`
        : ONBOARDING_ROUTE;

      redirect(`/api/auth/session-expired?next=${encodeURIComponent(back)}`);
    }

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

  const retryHref = token
    ? `${ONBOARDING_ROUTE}?token=${encodeURIComponent(token)}`
    : ONBOARDING_ROUTE;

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
