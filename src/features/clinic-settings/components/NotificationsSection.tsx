"use client";

import { useId, useState } from "react";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  LuxLinesSkeleton,
  LuxLoadFailed,
  LuxRetryButton,
  LuxToggle,
} from "@/shared/ui";
import { useClinicSettings } from "@/shared/hooks/useClinicSettings";
import { useMutationErrorToast } from "@/shared/hooks/useMutationErrorToast";
import { useCan } from "@/shared/providers/permissions-provider";
import type { ClinicNotifications } from "@/shared/types/clinic";
import { useUpdateClinicSettings } from "../hooks/useUpdateClinicSettings";

type ReminderKey = "appointment_reminder" | "appointment_confirmation";

const LABELS: Record<ReminderKey, string> = {
  appointment_reminder: "Lembrete na véspera",
  appointment_confirmation: "Botão Confirmar presença",
};

const REMINDERS_OFF: Record<ReminderKey, boolean> = {
  appointment_reminder: false,
  appointment_confirmation: false,
};

interface NotificationRowProps {
  label: string;
  description: string;
  checked: boolean;
  disabled: boolean;
  hint?: string;
  onCheckedChange: (checked: boolean) => void;
}

function NotificationRow({
  label,
  description,
  checked,
  disabled,
  hint,
  onCheckedChange,
}: Readonly<NotificationRowProps>) {
  const hintId = useId();

  return (
    <div className="flex items-start justify-between gap-4">
      <div className="space-y-0.5">
        <p className="text-body-sm font-medium text-neutral-800" aria-hidden>
          {label}
        </p>
        <p className="text-sm text-neutral-600">{description}</p>
        {hint && (
          <p id={hintId} className="text-caption text-neutral-600">
            {hint}
          </p>
        )}
      </div>
      <LuxToggle
        label={label}
        checked={checked}
        disabled={disabled}
        describedBy={hint ? hintId : undefined}
        onCheckedChange={onCheckedChange}
      />
    </div>
  );
}

export function NotificationsSection() {
  const canManage = useCan("settings.manage-clinic");
  const { data: settings, isLoading, isFetching, refetch } = useClinicSettings();
  const update = useUpdateClinicSettings();
  const showError = useMutationErrorToast("Não foi possível salvar os lembretes por e-mail.");
  const [draft, setDraft] = useState<ClinicNotifications | null>(null);

  const saved = settings?.notifications;
  const shown: Record<ReminderKey, boolean> | undefined =
    draft ?? saved ?? (settings && REMINDERS_OFF);
  const locked = !canManage || !saved || update.isPending;

  function handleChange(key: ReminderKey, checked: boolean) {
    if (!settings || !saved) return;

    const notifications: ClinicNotifications = { ...saved, [key]: checked };
    setDraft(notifications);

    update.mutate(
      {
        timezone: settings.timezone,
        business_hours: settings.business_hours,
        uses_commission: settings.uses_commission,
        notifications,
      },
      {
        onSuccess: () => {
          setDraft(null);
          toast.success(`${LABELS[key]} ${checked ? "ligado" : "desligado"}.`);
        },
        onError: (error) => {
          setDraft(null);
          showError(error);
        },
      },
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Lembretes por e-mail</CardTitle>
        <CardDescription>
          Define se a paciente recebe o lembrete do atendimento por e-mail na véspera.
        </CardDescription>
      </CardHeader>

      <CardContent>
        {isLoading && <LuxLinesSkeleton label="Carregando os lembretes por e-mail" />}

        {!isLoading && !shown && (
          <LuxLoadFailed
            title="Não foi possível carregar os lembretes por e-mail"
            action={<LuxRetryButton isFetching={isFetching} onRetry={refetch} />}
          />
        )}

        {!isLoading && shown && (
          <div className="space-y-4">
            <NotificationRow
              label={LABELS.appointment_reminder}
              description="Um e-mail na véspera com o dia e o horário do atendimento."
              checked={shown.appointment_reminder}
              disabled={locked}
              onCheckedChange={(checked) => handleChange("appointment_reminder", checked)}
            />
            <NotificationRow
              label={LABELS.appointment_confirmation}
              description="O lembrete leva um botão para a paciente confirmar a presença sem entrar no sistema."
              checked={shown.appointment_confirmation}
              disabled={locked || !shown.appointment_reminder}
              hint={saved && !shown.appointment_reminder ? "Só vale com o lembrete ligado" : undefined}
              onCheckedChange={(checked) => handleChange("appointment_confirmation", checked)}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
