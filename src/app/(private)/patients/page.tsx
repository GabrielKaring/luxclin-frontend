import { ClientsPage } from "@/features/patients/components/ClientsPage";
import { canAny } from "@/shared/lib/can";
import { requireSession } from "@/shared/lib/require-session";
import {
  LuxAccessDenied,
  LuxAccessUnconfirmed,
  LuxPageHeader,
  LuxProfileUnavailable,
} from "@/shared/ui";

export const metadata = { title: "Pacientes · Luxclin" };

const TITLE = "Pacientes";

export default async function Page() {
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

  if (!canAny(result.user.permissions, ["patients.view", "medical-records.view"])) {
    return (
      <div>
        <LuxPageHeader title={TITLE} />
        <LuxAccessDenied message="Seu perfil não tem acesso aos pacientes da clínica. Fale com um administrador da clínica se precisar dele." />
      </div>
    );
  }

  return <ClientsPage />;
}
