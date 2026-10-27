import { Suspense } from "react";
import { RoomsView } from "@/features/rooms/components/RoomsView";
import { guardPage } from "@/shared/lib/guard-page";
import { LuxCardGridSkeleton } from "@/shared/ui";

export const metadata = { title: "Salas e equipamentos · Luxclin" };

export default async function Page() {
  return guardPage({
    title: "Salas e equipamentos",
    permission: "resources.manage",
    deniedMessage:
      "Seu perfil não tem acesso às salas e aos equipamentos da clínica. Fale com um administrador se precisar dele.",
    render: () => (
      <Suspense fallback={<LuxCardGridSkeleton label="Carregando salas" />}>
        <RoomsView />
      </Suspense>
    ),
  });
}
