import Link from "next/link";
import { Link2Off } from "lucide-react";
import { Button } from "@/shared/ui";
import { AuthPanelHeader } from "./AuthPanelHeader";

export const MISSING_CLINIC_MESSAGE =
  "O cadastro de paciente é feito pelo link que a sua clínica envia. Peça o link à clínica e abra o cadastro por ele.";

interface PatientLinkNoticeProps {
  title: string;
  message: string;
  detail?: string;
  alert?: boolean;
  offerPasswordReset?: boolean;
}

export function PatientLinkNotice({
  title,
  message,
  detail,
  alert = false,
  offerPasswordReset = false,
}: Readonly<PatientLinkNoticeProps>) {
  return (
    <section className="flex flex-col gap-7">
      <div className="flex size-13 items-center justify-center rounded-full bg-primary-50 text-primary-600">
        <Link2Off aria-hidden className="size-6" />
      </div>

      <div>
        <AuthPanelHeader eyebrow="Cadastro de paciente" title={title} />
        <p role={alert ? "alert" : undefined} className="text-lead mt-2 text-pretty text-neutral-600">
          {message}
        </p>
        {detail && <p className="text-body-sm mt-3 text-pretty text-neutral-600">{detail}</p>}
      </div>

      <div className="flex flex-col gap-2">
        <Button asChild size="lg" variant="outline" className="text-body w-full">
          <Link href="/login" data-login-link>
            Já tenho conta — entrar
          </Link>
        </Button>
        {offerPasswordReset && (
          <Button asChild size="lg" variant="ghost" className="text-body w-full">
            <Link href="/forgot-password">Esqueci a senha</Link>
          </Button>
        )}
      </div>
    </section>
  );
}
