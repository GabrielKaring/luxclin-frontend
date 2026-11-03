import { Lock } from "lucide-react";

export function ReadOnlyClinicNotice() {
  return (
    <p
      className="flex items-start gap-2 rounded-lg bg-warning-bg p-3 text-body-sm text-warning-fg"
    >
      <Lock aria-hidden className="mt-0.5 size-4 shrink-0" />
      A clínica está em somente leitura. Dá para baixar o modelo e conferir a prévia, mas não para
      enviar arquivos nem importar pacientes.
    </p>
  );
}
