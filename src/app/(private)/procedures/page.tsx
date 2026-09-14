import { LuxPageHeader } from "@/shared/ui";
import { ProceduresPage } from "@/features/procedures/components/ProceduresPage";

export const metadata = { title: "Procedimentos · LuxClin" };

export default function Page() {
  return (
    <div>
      <LuxPageHeader
        title="Procedimentos"
        subtitle="Gerencie os procedimentos oferecidos pela clínica."
      />
      <ProceduresPage />
    </div>
  );
}
