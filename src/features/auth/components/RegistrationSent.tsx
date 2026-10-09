import { Button, FormAlert } from "@/shared/ui";
import { EmailSentPanel, SentAddress } from "./EmailSentPanel";
import { REGISTER_FAILURE_MESSAGE, type RegisterFormFailure } from "./RegisterClinicForm";
import { TooManyAttemptsNotice } from "./TooManyAttemptsNotice";

const DEFAULT_NOTE =
  "O link tem validade limitada e só pode ser usado uma vez. Não encontrou? Verifique a caixa de spam ou promoções.";

interface RegistrationSentProps {
  email: string;
  lead?: React.ReactNode;
  note?: React.ReactNode;
  onResend: () => void;
  onUseAnotherEmail: () => void;
  resending: boolean;
  cooldownSeconds: number;
  failure: RegisterFormFailure | null;
  waitSeconds: number;
}

function resendLabel(resending: boolean, cooldownSeconds: number): string {
  if (resending) return "Reenviando...";
  if (cooldownSeconds > 0) return `Reenviar em ${cooldownSeconds}s`;

  return "Reenviar e-mail";
}

export function RegistrationSent({
  email,
  lead,
  note = DEFAULT_NOTE,
  onResend,
  onUseAnotherEmail,
  resending,
  cooldownSeconds,
  failure,
  waitSeconds,
}: Readonly<RegistrationSentProps>) {
  return (
    <div className="flex flex-col gap-5">
      <EmailSentPanel
        eyebrow="Quase lá"
        title="Confira seu e-mail"
        lead={
          lead ?? (
            <>
              Enviamos um link para <SentAddress email={email} /> para você definir sua senha e
              acessar a clínica.
            </>
          )
        }
        note={note}
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={onResend}
              disabled={resending || cooldownSeconds > 0 || waitSeconds > 0}
            >
              {resendLabel(resending, cooldownSeconds)}
            </Button>
            <Button type="button" variant="ghost" onClick={onUseAnotherEmail}>
              Usar outro e-mail
            </Button>
          </>
        }
      />

      {failure === "throttled" && <TooManyAttemptsNotice waitSeconds={waitSeconds} />}

      {failure === "general" && <FormAlert>{REGISTER_FAILURE_MESSAGE}</FormAlert>}
    </div>
  );
}
