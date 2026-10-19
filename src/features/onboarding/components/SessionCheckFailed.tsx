import { Button, LuxLoadFailed } from "@/shared/ui";
import { OnboardingShell } from "./OnboardingShell";
import { onboardingHref } from "../lib/href";

export function SessionCheckFailed({ token }: Readonly<{ token?: string }>) {
  const retryHref = onboardingHref(token);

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
