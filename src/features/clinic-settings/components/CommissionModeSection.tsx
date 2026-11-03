"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  LuxBadge,
  LuxConfirmDialog,
  LuxLinesSkeleton,
  LuxLoadFailed,
  LuxRetryButton,
} from "@/shared/ui";
import { useClinicSettings } from "@/shared/hooks/useClinicSettings";
import { useCan } from "@/shared/providers/permissions-provider";
import { useSettingsErrorToast } from "../hooks/useSettingsErrorToast";
import { useUpdateClinicSettings } from "../hooks/useUpdateClinicSettings";

export function CommissionModeSection() {
  const router = useRouter();
  const canManage = useCan("settings.manage-clinic");
  const { data: settings, isLoading, isError, isFetching, refetch } = useClinicSettings();
  const update = useUpdateClinicSettings();
  const showError = useSettingsErrorToast();
  const [pendingMode, setPendingMode] = useState<boolean | null>(null);

  const usesCommission = settings?.uses_commission ?? false;
  const turningOn = pendingMode ?? !usesCommission;

  function handleConfirm() {
    if (!settings || pendingMode === null) return;

    update.mutate(
      {
        timezone: settings.timezone,
        business_hours: settings.business_hours,
        uses_commission: pendingMode,
      },
      {
        onSuccess: () => {
          setPendingMode(null);
          toast.success(
            pendingMode
              ? "A clínica passa a gerar comissão nos próximos atendimentos concluídos."
              : "A clínica deixa de gerar comissão nos próximos atendimentos concluídos.",
          );
          router.refresh();
        },
        onError: (error) => showError(error, "Não foi possível salvar o modelo de remuneração."),
      },
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Modelo de remuneração</CardTitle>
        <CardDescription>
          Define se os atendimentos concluídos geram comissão para o profissional.
        </CardDescription>
      </CardHeader>

      <CardContent>
        {isLoading && <LuxLinesSkeleton label="Carregando o modelo de remuneração" />}

        {!isLoading && isError && !settings && (
          <LuxLoadFailed
            title="Não foi possível carregar o modelo de remuneração"
            action={<LuxRetryButton isFetching={isFetching} onRetry={refetch} />}
          />
        )}

        {!isLoading && settings && (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <LuxBadge variant={usesCommission ? "success" : "neutral"} dot>
                {usesCommission ? "Trabalha com comissão" : "Não trabalha com comissão"}
              </LuxBadge>
              <p className="text-sm text-neutral-600">
                A mudança vale para os próximos atendimentos concluídos. As comissões já
                registradas continuam como estão.
              </p>
            </div>

            {canManage && (
              <Button
                variant="outline"
                disabled={update.isPending}
                onClick={() => setPendingMode(!usesCommission)}
              >
                {usesCommission ? "Desativar comissão" : "Ativar comissão"}
              </Button>
            )}
          </div>
        )}
      </CardContent>

      <LuxConfirmDialog
        open={pendingMode !== null}
        onOpenChange={(open) => !open && setPendingMode(null)}
        title={turningOn ? "Ativar comissão" : "Desativar comissão"}
        description={
          turningOn ? (
            <p>
              Os atendimentos concluídos a partir de agora passam a gerar comissão para o
              profissional, conforme o percentual de cada procedimento.
            </p>
          ) : (
            <>
              <p>Os atendimentos concluídos a partir de agora deixam de gerar comissão.</p>
              <p className="mt-2">
                As comissões já registradas permanecem, e o extrato dos períodos anteriores
                continua disponível.
              </p>
            </>
          )
        }
        confirmLabel={turningOn ? "Ativar comissão" : "Desativar comissão"}
        pendingLabel="Salvando…"
        pending={update.isPending}
        onConfirm={handleConfirm}
      />
    </Card>
  );
}
