import { Suspense } from "react";
import { RoomsView } from "@/features/rooms/components/RoomsView";
import { LuxCardGridSkeleton } from "@/shared/ui";

export const metadata = { title: "Salas e equipamentos · Luxclin" };

export default function Page() {
  return (
    <Suspense fallback={<LuxCardGridSkeleton label="Carregando salas" />}>
      <RoomsView />
    </Suspense>
  );
}
