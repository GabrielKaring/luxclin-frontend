import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { requireSession } from "@/shared/lib/require-session";
import { signOutAction } from "@/features/auth/actions";
import { ClinicTimezoneProvider } from "@/features/client-portal/hooks/useClinicTimezone";
import {
  Button,
  LuxAccessUnconfirmed,
  LuxProfileUnavailable,
  PortalLayout,
} from "@/shared/ui";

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

export default async function ClientPortalLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const result = await requireSession();

  if (result.status === "forbidden") {
    return (
      <PortalLayout headerAction={<SignOutButton />}>
        <LuxAccessUnconfirmed message="Sua sessão está ativa, mas o sistema não conseguiu ler suas permissões. Tente novamente em alguns instantes ou fale com a clínica." />
      </PortalLayout>
    );
  }

  if (result.status === "unavailable") {
    return (
      <PortalLayout headerAction={<SignOutButton />}>
        <LuxProfileUnavailable />
      </PortalLayout>
    );
  }

  if (!result.user.roles.includes("client")) {
    redirect("/dashboard");
  }

  return (
    <PortalLayout userName={result.user.name} showNav headerAction={<SignOutButton />}>
      <ClinicTimezoneProvider timezone={result.user.clinicTimezone}>
        {children}
      </ClinicTimezoneProvider>
    </PortalLayout>
  );
}
