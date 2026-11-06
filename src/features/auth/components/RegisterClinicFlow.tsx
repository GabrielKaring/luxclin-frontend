"use client";

import { useState } from "react";
import { useForm, type Path } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { DEFAULT_WAIT_SECONDS } from "@/shared/lib/throttle";
import { useRetryAfterCountdown } from "@/shared/hooks/useRetryAfterCountdown";
import { AuthLayout } from "@/shared/ui";
import { registerClinicSchema, type RegisterClinicSchema } from "../schemas";
import { useRegisterClinic, type RegisterClinicError } from "../hooks/useRegisterClinic";
import { applyFieldErrors } from "../lib/fieldErrors";
import { AuthSwitchLink } from "./AuthSwitchLink";
import { RegisterClinicForm, type RegisterFormFailure } from "./RegisterClinicForm";
import { RegistrationSent } from "./RegistrationSent";

const RESEND_COOLDOWN_SECONDS = 30;

const FIELD_BY_API_KEY: Record<string, Path<RegisterClinicSchema>> = {
  clinic_name: "clinicName",
  owner_name: "ownerName",
  email: "email",
  terms_accepted: "termsAccepted",
};

const EMPTY_FORM: RegisterClinicSchema = {
  clinicName: "",
  ownerName: "",
  email: "",
  termsAccepted: false,
};

interface RegisterClinicFlowProps {
  copyrightYear: number;
}

export function RegisterClinicFlow({ copyrightYear }: Readonly<RegisterClinicFlowProps>) {
  const [sent, setSent] = useState<RegisterClinicSchema | null>(null);
  const [failure, setFailure] = useState<RegisterFormFailure | null>(null);
  const throttle = useRetryAfterCountdown();
  const resendCooldown = useRetryAfterCountdown();
  const registerClinic = useRegisterClinic();

  const form = useForm<RegisterClinicSchema>({
    resolver: zodResolver(registerClinicSchema),
    defaultValues: EMPTY_FORM,
  });

  function handleFailure(error: RegisterClinicError) {
    if (error.code === "TOO_MANY_REQUESTS") {
      throttle.start(error.retryAfter ?? DEFAULT_WAIT_SECONDS);
      setFailure("throttled");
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

  function send(payload: RegisterClinicSchema) {
    setFailure(null);

    registerClinic.mutate(payload, {
      onSuccess: () => {
        setSent(payload);
        resendCooldown.start(RESEND_COOLDOWN_SECONDS);
      },
      onError: handleFailure,
    });
  }

  function keepOnlyThrottle() {
    setFailure((current) => (current === "throttled" ? current : null));
  }

  function backToForm() {
    registerClinic.reset();
    keepOnlyThrottle();
    setSent(null);
  }

  return (
    <AuthLayout
      quote={
        <>
          Comece hoje. <em>Sem cartão de crédito.</em>
        </>
      }
      copyrightYear={copyrightYear}
      subtitle="Crie a conta da clínica e convide sua equipe depois, cada um com o próprio perfil de acesso."
      topSlot={
        sent ? (
          <AuthSwitchLink href="/login">Voltar para o login</AuthSwitchLink>
        ) : (
          <AuthSwitchLink prompt="Já tem conta?" href="/login">
            Entrar
          </AuthSwitchLink>
        )
      }
    >
      {sent ? (
        <RegistrationSent
          email={sent.email}
          onResend={() => send(sent)}
          onUseAnotherEmail={backToForm}
          resending={registerClinic.isPending}
          cooldownSeconds={resendCooldown.waitSeconds}
          failure={failure}
          waitSeconds={throttle.waitSeconds}
        />
      ) : (
        <RegisterClinicForm
          form={form}
          onSubmit={send}
          onInvalid={keepOnlyThrottle}
          pending={registerClinic.isPending}
          failure={failure}
          waitSeconds={throttle.waitSeconds}
        />
      )}
    </AuthLayout>
  );
}
