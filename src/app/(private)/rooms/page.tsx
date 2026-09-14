import { LuxPageHeader } from "@/shared/ui";
import { RoomsPage } from "@/features/rooms/components/RoomsPage";

export const metadata = { title: "Salas · LuxClin" };

export default function Page() {
  return (
    <div>
      <LuxPageHeader title="Salas" subtitle="Gerencie as salas de atendimento da clínica." />
      <RoomsPage />
    </div>
  );
}
