import { ProfessionalsView } from "@/features/professionals/components/ProfessionalsView";
import { guardPage } from "@/shared/lib/guard-page";

export const metadata = { title: "Profissionais · Luxclin" };

export default async function ProfessionalsPage() {
  return guardPage({
    title: "Profissionais",
    permission: "professionals.view",
    deniedMessage:
      "Seu perfil não tem acesso à gestão de profissionais. Fale com um administrador da clínica se precisar dele.",
    render: (user) => (
      <ProfessionalsView usesCommission={user.usesCommission} currentUserEmail={user.email} />
    ),
  });
}
