import { ProceduresPage } from "@/features/procedures/components/ProceduresPage";
import { can } from "@/shared/lib/can";
import { requireSession } from "@/shared/lib/require-session";
import {
  LuxAccessDenied,
  LuxAccessUnconfirmed,
  LuxPageHeader,
  LuxProfileUnavailable,
} from "@/shared/ui";

export const metadata = { title: "Procedimentos · Luxclin" };

const TITLE = "Procedimentos";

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

  if (!can(result.user.permissions, "settings.manage-services")) {
    return (
      <div>
        <LuxPageHeader title={TITLE} />
        <LuxAccessDenied message="Seu perfil não tem acesso à gestão de procedimentos. Fale com um administrador da clínica se precisar dele." />
      </div>
    );
  }

  return <ProceduresPage />;
}
