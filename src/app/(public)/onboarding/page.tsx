import { redirect } from "next/navigation";
import { Mail } from "lucide-react";
import { Card, CardContent, LuxEmptyState } from "@/shared/ui";
import { getCurrentUserResult } from "@/shared/lib/get-current-user";

export default async function OnboardingPage() {
  const session = await getCurrentUserResult();

  if (session.status === "ok" && session.user.onboardingCompleted) {
    redirect("/dashboard");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md space-y-6">
        <div className="space-y-1 text-center">
          <h1 className="text-2xl font-bold tracking-tight">Luxclin</h1>
          <p className="text-sm text-muted-foreground">Cadastro da sua clínica</p>
        </div>
        <Card>
          <CardContent className="pt-6">
            <LuxEmptyState
              icon={<Mail className="size-6" />}
              title="Abra o link que enviamos por e-mail"
              message="O cadastro da clínica começa pelo convite enviado para o e-mail da compra. Sem esse link, não há por onde continuar aqui."
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
