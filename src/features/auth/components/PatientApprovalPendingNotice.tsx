import { MailCheck } from "lucide-react";
import { AuthPanelHeader } from "./AuthPanelHeader";

export function PatientApprovalPendingNotice() {
  return (
    <section className="flex flex-col gap-7">
      <div className="flex size-13 items-center justify-center rounded-full bg-primary-50 text-primary-600">
        <MailCheck aria-hidden className="size-6" />
      </div>

      <div>
        <AuthPanelHeader eyebrow="Cadastro de paciente" title="Aguardando a clínica" />
        <output className="text-lead mt-2 block text-pretty text-neutral-600">
          Cadastro recebido: a clínica vai liberar seu acesso e avisaremos por e-mail.
        </output>
      </div>
    </section>
  );
}
