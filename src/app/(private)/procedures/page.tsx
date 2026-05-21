import { ProceduresPage } from "@/features/procedures/components/ProceduresPage";

export const metadata = { title: "Procedimentos · LuxClin" };

export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Procedimentos</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Gerencie os procedimentos oferecidos pela clínica.
        </p>
      </div>
      <ProceduresPage />
    </div>
  );
}
