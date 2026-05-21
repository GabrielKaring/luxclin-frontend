import { RoomsPage } from "@/features/rooms/components/RoomsPage";

export const metadata = { title: "Salas · LuxClin" };

export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Salas</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Gerencie as salas de atendimento da clínica.
        </p>
      </div>
      <RoomsPage />
    </div>
  );
}
