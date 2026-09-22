"use client";

import { toast } from "sonner";
import { useHydrated } from "@/shared/hooks/useHydrated";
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
import type { ClinicNotifications } from "@/shared/types/clinic";
import { useUpdateClinicSettings } from "../hooks/useUpdateClinicSettings";

const DEFAULT_NOTIFICATIONS: ClinicNotifications = {
  appointment_reminder: true,
  appointment_confirmation: true,
  schedule_review: true,
};

const OPTIONS: ReadonlyArray<{
  key: keyof ClinicNotifications;
  title: string;
  description: string;
}> = [
  {
    key: "appointment_reminder",
    title: "Lembrete de agendamento",
    description: "Avisa o paciente antes do atendimento.",
  },
  {
    key: "appointment_confirmation",
    title: "Confirmação de agendamento",
    description: "Pede ao paciente que confirme a presença.",
  },
  {
    key: "schedule_review",
    title: "Revisão da agenda",
    description: "Alerta a equipe sobre agendamentos que precisam de revisão.",
  },
];

export function NotificationsSection() {
  const hydrated = useHydrated();
  const { data: settings, isPending, isError, isFetching, refetch } = useClinicSettings();
  const update = useUpdateClinicSettings();

  const current = settings?.notifications ?? DEFAULT_NOTIFICATIONS;

  function handleChange(key: keyof ClinicNotifications, value: boolean) {
    if (!settings) return;

    update.mutate(
      {
        timezone: settings.timezone,
        business_hours: settings.business_hours,
        notifications: { ...current, [key]: value },
      },
      {
        onSuccess: () => toast.success("Preferência de notificação salva."),
        onError: () => toast.error("Não foi possível salvar a preferência de notificação."),
      },
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Notificações</CardTitle>
        <CardDescription>Mensagens automáticas enviadas pela clínica</CardDescription>
      </CardHeader>

      <CardContent>
        {isPending && <LuxLinesSkeleton label="Carregando notificações" />}

        {!isPending && isError && !settings && (
          <LuxLoadFailed
            title="Não foi possível carregar as notificações"
            action={<LuxRetryButton isFetching={isFetching} onRetry={refetch} />}
          />
        )}

        {settings && (
          <ul className="divide-y divide-neutral-200">
            {OPTIONS.map((option) => (
              <li key={option.key} className="flex items-center justify-between gap-4 py-3">
                <div>
                  <p className="text-body-sm font-medium text-neutral-900">{option.title}</p>
                  <p className="text-body-sm text-neutral-600">{option.description}</p>
                </div>
                <LuxToggle
                  label={option.title}
                  checked={current[option.key]}
                  disabled={!hydrated || update.isPending}
                  onCheckedChange={(value) => handleChange(option.key, value)}
                />
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
