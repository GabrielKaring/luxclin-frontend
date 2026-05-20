import { EquipmentPage } from "@/features/equipment/components/EquipmentPage";

export const metadata = { title: "Equipamentos · LuxClin" };

export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Equipamentos</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Gerencie os equipamentos da clínica e seus vínculos com salas.
        </p>
      </div>
      <EquipmentPage />
    </div>
  );
}
