"use client";

import { useState } from "react";
import { useForm, type Path } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { DEFAULT_WAIT_SECONDS } from "@/shared/lib/throttle";
import { AuthLayout } from "@/shared/ui";
import { registerPatientSchema, type RegisterPatientSchema } from "../schemas";
import {
  CLINIC_FIELD,
  useRegisterPatient,
  type RegisterPatientError,
} from "../hooks/useRegisterPatient";
import { useRetryAfterCountdown } from "@/shared/hooks/useRetryAfterCountdown";
import { applyFieldErrors } from "../lib/fieldErrors";
import { AuthSwitchLink } from "./AuthSwitchLink";
import { SentAddress } from "./EmailSentPanel";
import { MISSING_CLINIC_MESSAGE, PatientLinkNotice } from "./PatientLinkNotice";
import { PatientRegistrationForm } from "./PatientRegistrationForm";
import type { RegisterFormFailure } from "./RegisterClinicForm";
import { RegistrationSent } from "./RegistrationSent";

const RESEND_COOLDOWN_SECONDS = 30;

const SENT_NOTE =
  "O link vale por 48 horas. Não encontrou? Verifique a caixa de spam ou promoções. Um novo envio invalida o link anterior.";

const FIELD_BY_API_KEY: Record<string, Path<RegisterPatientSchema>> = {
  name: "name",
  email: "email",
  cpf: "cpf",
  phone: "phone",
};

const EMPTY_FORM: RegisterPatientSchema = { name: "", email: "", cpf: "", phone: "" };

interface PatientRegistrationFlowProps {
  clinicId: string | null;
  copyrightYear: number;
}

export function PatientRegistrationFlow({
  clinicId,
  copyrightYear,
}: Readonly<PatientRegistrationFlowProps>) {
  const [sent, setSent] = useState<RegisterPatientSchema | null>(null);
  const [failure, setFailure] = useState<RegisterFormFailure | null>(null);
  const [clinicRefusal, setClinicRefusal] = useState<string | null>(null);
  const throttle = useRetryAfterCountdown();
  const resendCooldown = useRetryAfterCountdown();
  const registerPatient = useRegisterPatient();

  const form = useForm<RegisterPatientSchema>({
    resolver: zodResolver(registerPatientSchema),
    defaultValues: EMPTY_FORM,
  });

  function handleFailure(error: RegisterPatientError) {
    if (error.code === "TOO_MANY_REQUESTS") {
      throttle.start(error.retryAfter ?? DEFAULT_WAIT_SECONDS);
      setFailure("throttled");
      return;
    }

    if (error.code === "VALIDATION_ERROR" && error.fields[CLINIC_FIELD]) {
      setClinicRefusal(error.fields[CLINIC_FIELD]);
      return;
    }

    if (
      error.code === "VALIDATION_ERROR" &&
      applyFieldErrors(error.fields, FIELD_BY_API_KEY, form.setError) > 0
    ) {
      setSent(null);
      return;
    }

    setFailure("general");
  }

  function send(payload: RegisterPatientSchema) {
    if (!clinicId) return;

    setFailure(null);

    registerPatient.mutate(
      { ...payload, clinicId },
      {
        onSuccess: () => {
          setSent(payload);
          resendCooldown.start(RESEND_COOLDOWN_SECONDS);
        },
        onError: handleFailure,
      }
    );
  }

  function keepOnlyThrottle() {
    setFailure((current) => (current === "throttled" ? current : null));
  }

  function backToForm() {
    registerPatient.reset();
    keepOnlyThrottle();
    setSent(null);
  }

  function content() {
    if (!clinicId) {
      return <PatientLinkNotice title="Use o link da sua clínica" message={MISSING_CLINIC_MESSAGE} />;
    }

    if (clinicRefusal) {
      return <PatientLinkNotice title="Cadastro indisponível" message={clinicRefusal} alert />;
    }

    if (sent) {
      return (
        <RegistrationSent
          email={sent.email}
          lead={
            <>
              Se o endereço <SentAddress email={sent.email} /> puder ser cadastrado, você vai
              receber um link para confirmar e definir sua senha. Se ele já tiver conta, vai receber
              orientação para entrar.
            </>
          }
          note={SENT_NOTE}
          onResend={() => send(sent)}
          onUseAnotherEmail={backToForm}
          resending={registerPatient.isPending}
          cooldownSeconds={resendCooldown.waitSeconds}
          failure={failure}
          waitSeconds={throttle.waitSeconds}
        />
      );
    }

    return (
      <PatientRegistrationForm
        form={form}
        onSubmit={send}
        onInvalid={keepOnlyThrottle}
        pending={registerPatient.isPending}
        failure={failure}
        waitSeconds={throttle.waitSeconds}
      />
    );
  }

  return (
    <AuthLayout
      quote={
        <>
          Seus agendamentos, <em>na palma da mão.</em>
        </>
      }
      copyrightYear={copyrightYear}
      subtitle="Acompanhe seus horários e seus dados na clínica pelo portal do paciente."
      topSlot={
        <AuthSwitchLink prompt="Já tem conta?" href="/login">
          Entrar
        </AuthSwitchLink>
      }
    >
      {content()}
    </AuthLayout>
  );
}
