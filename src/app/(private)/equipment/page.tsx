import { LuxPageHeader } from "@/shared/ui";
import { EquipmentPage } from "@/features/equipment/components/EquipmentPage";

export const metadata = { title: "Equipamentos · LuxClin" };

export default function Page() {
  return (
    <div>
      <LuxPageHeader
        title="Equipamentos"
        subtitle="Gerencie os equipamentos da clínica e seus vínculos com salas."
      />
      <EquipmentPage />
    </div>
  );
}
