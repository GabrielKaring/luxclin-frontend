import { Suspense } from "react";
import { RoomsView } from "@/features/rooms/components/RoomsView";
import { can } from "@/shared/lib/can";
import { requireSession } from "@/shared/lib/require-session";
import {
  LuxAccessDenied,
  LuxAccessUnconfirmed,
  LuxCardGridSkeleton,
  LuxPageHeader,
  LuxProfileUnavailable,
} from "@/shared/ui";

export const metadata = { title: "Salas e equipamentos · Luxclin" };

const TITLE = "Salas e equipamentos";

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

  if (!can(result.user.permissions, "resources.manage")) {
    return (
      <div>
        <LuxPageHeader title={TITLE} />
        <LuxAccessDenied message="Seu perfil não tem acesso à gestão de salas e equipamentos. Fale com um administrador da clínica se precisar dele." />
      </div>
    );
  }

  return (
    <Suspense fallback={<LuxCardGridSkeleton label="Carregando salas" />}>
      <RoomsView />
    </Suspense>
  );
}
