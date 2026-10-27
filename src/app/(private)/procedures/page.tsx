import { ProceduresPage } from "@/features/procedures/components/ProceduresPage";
import { guardPage } from "@/shared/lib/guard-page";

export const metadata = { title: "Procedimentos · Luxclin" };

export default async function Page() {
  return guardPage({
    title: "Procedimentos",
    permission: "settings.manage-services",
    deniedMessage:
      "Seu perfil não tem acesso aos procedimentos da clínica. Fale com um administrador se precisar dele.",
    render: () => <ProceduresPage />,
  });
}
