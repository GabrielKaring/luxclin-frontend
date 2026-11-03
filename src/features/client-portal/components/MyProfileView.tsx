"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, Info } from "lucide-react";
import { Button, CARD_FRAME, Input, Label, LuxPageHeader, LuxRetryButton } from "@/shared/ui";
import { maskPhone } from "@/shared/lib/phone";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { errorCode } from "@/shared/lib/http-error";
import { cn } from "@/shared/lib/utils";
import { portalProfileSchema, type PortalProfileSchema } from "../schemas";
import { ProfileError, usePortalProfile, useUpdatePortalProfile } from "../hooks/usePortalProfile";
import { isPortalUnavailable, PORTAL_UNAVAILABLE_MESSAGE } from "@/shared/lib/portal-unavailable";

interface MyProfileViewProps {
  name: string;
  email: string;
  children?: React.ReactNode;
}

export function MyProfileView({ name, email, children }: Readonly<MyProfileViewProps>) {
  const [generalError, setGeneralError] = useState<string | null>(null);
  const profile = usePortalProfile();
  const updateProfile = useUpdatePortalProfile();
  const hydrated = useHydrated();

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<PortalProfileSchema>({
    resolver: zodResolver(portalProfileSchema),
    defaultValues: { phone: "" },
    values: profile.data ? { phone: profile.data.phone ?? "" } : undefined,
  });

  function onSubmit(data: PortalProfileSchema) {
    setGeneralError(null);

    updateProfile.mutate(
      { phone: data.phone === "" ? null : data.phone },
      {
        onError: (error) => {
          const fieldError = error instanceof ProfileError ? error.fields.phone : undefined;

          if (fieldError) {
            setError("phone", { message: fieldError });
            return;
          }

          setGeneralError(
            error instanceof ProfileError
              ? error.message
              : "Não foi possível salvar seus dados. Verifique a conexão e tente de novo."
          );
        },
      }
    );
  }

  return (
    <div>
      <LuxPageHeader title="Seu perfil" subtitle="Como a clínica entra em contato com você." />

      <dl className={cn(CARD_FRAME, "mb-6 space-y-3 p-4")}>
        <div>
          <dt className="text-h3">Nome</dt>
          <dd className="text-body-sm mt-0.5 text-neutral-800">{name}</dd>
        </div>
        <div>
          <dt className="text-h3">E-mail</dt>
          <dd className="text-body-sm mt-0.5 break-all text-neutral-800">{email}</dd>
        </div>
      </dl>

      {profile.isPending && (
        <p className="text-body-sm text-neutral-600">Carregando seu telefone…</p>
      )}

      {profile.isError && (
        <div className="text-body-sm rounded-md border border-danger-border bg-danger-bg p-3 text-danger-fg">
          <p role="alert" className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            {isPortalUnavailable(errorCode(profile.error))
              ? PORTAL_UNAVAILABLE_MESSAGE
              : "Não foi possível carregar o telefone que a clínica tem hoje. Sem ele, salvar agora apagaria o número atual — tente carregar de novo."}
          </p>
          <div className="mt-3">
            <LuxRetryButton
              isFetching={profile.isFetching}
              onRetry={() => void profile.refetch()}
            />
          </div>
        </div>
      )}

      {profile.isSuccess && profile.data && (
        <form onSubmit={handleSubmit(onSubmit)} method="post" className="space-y-4" noValidate>
          <div>
            <Label htmlFor="phone">Telefone</Label>
            <p id="phone-hint" className="text-body-sm mt-1 text-neutral-600">
              {profile.data.phone
                ? "Deixe em branco para remover o número que a clínica tem hoje."
                : "Você ainda não cadastrou um telefone para a clínica falar com você."}
            </p>
            <Controller
              control={control}
              name="phone"
              render={({ field }) => (
                <Input
                  {...field}
                  id="phone"
                  inputMode="tel"
                  placeholder="(00) 00000-0000"
                  className="mt-2"
                  aria-invalid={!!errors.phone}
                  aria-describedby={errors.phone ? "phone-hint phone-error" : "phone-hint"}
                  onChange={(event) => field.onChange(maskPhone(event.target.value))}
                />
              )}
            />
            {errors.phone && (
              <p id="phone-error" role="alert" className="text-body-sm mt-1 text-danger-fg">
                {errors.phone.message}
              </p>
            )}
          </div>

          {generalError && (
            <p
              role="alert"
              className="text-body-sm flex items-start gap-2 rounded-md border border-danger-border bg-danger-bg p-3 text-danger-fg"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              {generalError}
            </p>
          )}

          <Button type="submit" className="w-full sm:w-auto" disabled={!hydrated || updateProfile.isPending}>
            {updateProfile.isPending ? "Salvando…" : "Salvar telefone"}
          </Button>
        </form>
      )}

      {children && <div className="mt-6">{children}</div>}

      <p className="text-body-sm mt-6 flex items-start gap-2 rounded-md border border-neutral-200 bg-neutral-50 p-3 text-neutral-600">
        <Info className="mt-0.5 size-4 shrink-0 text-neutral-400" />
        <span>
          Para trocar seu e-mail, fale com a clínica. É uma alteração que precisa de confirmação
          para proteger sua conta.
        </span>
      </p>
    </div>
  );
}
