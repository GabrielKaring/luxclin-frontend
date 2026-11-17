"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, type Path } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { PASSWORD_HINT } from "@/shared/lib/password";
import { useRetryAfterCountdown } from "@/shared/hooks/useRetryAfterCountdown";
import { Button, FormAlert, Label, TooManyAttemptsNotice } from "@/shared/ui";
import { confirmPatientRegistrationAction } from "../actions";
import { applyFieldErrors } from "../lib/fieldErrors";
import { newPasswordSchema, type NewPasswordSchema } from "../schemas";
import { AuthPanelHeader } from "./AuthPanelHeader";
import { PasswordInput } from "./PasswordInput";
import { PatientApprovalPendingNotice } from "./PatientApprovalPendingNotice";
import { PatientLinkNotice } from "./PatientLinkNotice";

const MISSING_TOKEN_MESSAGE =
  "Este link está incompleto. Abra o link do e-mail de confirmação do cadastro.";

const REFUSED_DETAIL =
  "Para fazer o cadastro de novo, abra o link de cadastro que a sua clínica enviou ou peça um novo à clínica. Se você já tem conta, entre com seu e-mail e senha.";

const UNAVAILABLE_MESSAGE =
  "Não foi possível concluir o cadastro agora. Tente novamente em instantes.";

const FIELD_BY_API_KEY: Record<string, Path<NewPasswordSchema>> = {
  password: "password",
  password_confirmation: "confirmPassword",
};

type ConfirmFailure = "throttled" | "general";

function submitLabel(completed: boolean, pending: boolean): string {
  if (completed) return "Entrando no portal...";
  if (pending) return "Salvando...";

  return "Concluir cadastro";
}

export function PatientConfirmForm({ token }: Readonly<{ token: string | null }>) {
  const router = useRouter();
  const hydrated = useHydrated();
  const [pending, setPending] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [awaitingApproval, setAwaitingApproval] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [failure, setFailure] = useState<ConfirmFailure | null>(null);
  const throttle = useRetryAfterCountdown();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<NewPasswordSchema>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  function keepOnlyThrottle() {
    setFailure((current) => (current === "throttled" ? current : null));
  }

  async function onSubmit(data: NewPasswordSchema) {
    if (!token) return;

    setPending(true);
    setFailure(null);

    const result = await confirmPatientRegistrationAction({ token, ...data }).catch(() => null);

    if (result?.status === "ok") {
      setCompleted(true);
      router.replace("/portal");
      return;
    }

    setPending(false);

    if (result?.status === "pending-approval") {
      setAwaitingApproval(true);
      return;
    }

    if (result?.status === "link-refused") {
      setRefusal(result.message);
      return;
    }

    if (result?.status === "throttled") {
      throttle.start(result.retryAfter);
      setFailure("throttled");
      return;
    }

    if (
      result?.status === "invalid-fields" &&
      applyFieldErrors(result.fields, FIELD_BY_API_KEY, setError) > 0
    ) {
      return;
    }

    setFailure("general");
  }

  if (!token || refusal) {
    return (
      <PatientLinkNotice
        title="Link não vale mais"
        message={refusal ?? MISSING_TOKEN_MESSAGE}
        detail={REFUSED_DETAIL}
        alert={refusal !== null}
        offerPasswordReset
      />
    );
  }

  if (awaitingApproval) return <PatientApprovalPendingNotice />;

  const busy = pending || completed;

  return (
    <section className="flex flex-col gap-7">
      <AuthPanelHeader
        eyebrow="Cadastro de paciente"
        title="Defina sua senha"
        lead="É a senha que você vai usar para entrar no portal do paciente."
      />

      <form
        onSubmit={handleSubmit(onSubmit, keepOnlyThrottle)}
        method="post"
        className="flex flex-col gap-4.5"
        noValidate
      >
        <div className="space-y-2">
          <Label htmlFor="password">Senha</Label>
          <PasswordInput
            id="password"
            autoComplete="new-password"
            placeholder="Crie uma senha"
            aria-invalid={!!errors.password}
            aria-describedby={errors.password ? "password-hint password-error" : "password-hint"}
            {...register("password")}
          />
          <p id="password-hint" className="text-body-sm text-neutral-600">
            {PASSWORD_HINT}
          </p>
          {errors.password && (
            <p id="password-error" role="alert" className="text-body-sm text-danger-fg">
              {errors.password.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="confirmPassword">Confirmar senha</Label>
          <PasswordInput
            id="confirmPassword"
            autoComplete="new-password"
            placeholder="Repita a senha"
            aria-invalid={!!errors.confirmPassword}
            aria-describedby={errors.confirmPassword ? "confirm-error" : undefined}
            {...register("confirmPassword")}
          />
          {errors.confirmPassword && (
            <p id="confirm-error" role="alert" className="text-body-sm text-danger-fg">
              {errors.confirmPassword.message}
            </p>
          )}
        </div>

        {failure === "throttled" && <TooManyAttemptsNotice waitSeconds={throttle.waitSeconds} />}

        {failure === "general" && <FormAlert>{UNAVAILABLE_MESSAGE}</FormAlert>}

        <Button
          type="submit"
          size="lg"
          className="text-body w-full"
          disabled={!hydrated || busy || throttle.isWaiting}
        >
          {submitLabel(completed, pending)}
        </Button>
      </form>
    </section>
  );
}
