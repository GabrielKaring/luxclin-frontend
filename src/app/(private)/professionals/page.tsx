import { ProfessionalsView } from "@/features/professionals/components/ProfessionalsView";
import { requireSession } from "@/shared/lib/require-session";
import {
  LuxAccessDenied,
  LuxAccessUnconfirmed,
  LuxPageHeader,
  LuxProfileUnavailable,
} from "@/shared/ui";
import { hasPrivilegedRole } from "@/shared/types/user";

export const metadata = { title: "Profissionais · Luxclin" };

const TITLE = "Profissionais";

export default async function ProfessionalsPage() {
  const result = await requireSession();

  if (result.status === "forbidden") {
    return (
      <div>
        <LuxPageHeader title={TITLE} />
        <LuxAccessUnconfirmed />
      </div>
    );
  }

  if (result.status === "unavailable") {
    return (
      <div>
        <LuxPageHeader title={TITLE} />
        <LuxProfileUnavailable />
      </div>
    );
  }

  if (!hasPrivilegedRole(result.user.roles)) {
    return (
      <div>
        <LuxPageHeader title={TITLE} />
        <LuxAccessDenied message="Seu perfil não tem acesso à gestão de profissionais. Fale com um administrador da clínica se precisar dele." />
      </div>
    );
  }

  return (
    <ProfessionalsView
      usesCommission={result.user.usesCommission}
      currentUserEmail={result.user.email}
    />
  );
}
