"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Pencil, Ban, UserX, FileText, Sparkles, Trash2 } from "lucide-react";
import {
  AccessDeniedNotice,
  Button,
  LuxEmptyState,
  LuxListSkeleton,
  LuxLoadFailed,
  LuxPatientIdentityCard,
  LuxRetryButton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/shared/ui";
import { useClient } from "@/shared/hooks/useClient";
import { ClientNotFoundError } from "@/shared/lib/clients/errors";
import { isAccessDenied } from "@/shared/lib/http-error";
import { formatDate } from "@/shared/lib/utils";
import { useCan } from "@/shared/providers/permissions-provider";
import type { Client, Gender } from "@/shared/types/client";
import { useClientAppointments } from "@/shared/hooks/useClientAppointments";
import { useClientSummary } from "@/shared/hooks/useClientSummary";
import { ClientFormDrawer } from "./ClientFormDrawer";
import { ConfirmDeactivateClientDialog } from "./ConfirmDeactivateClientDialog";
import { ConfirmDeleteClientDialog } from "./ConfirmDeleteClientDialog";
import { ClientAppointmentsTab } from "./ClientAppointmentsTab";

const ACCESS_DENIED_MESSAGE =
  "Seu perfil não tem acesso aos pacientes da clínica. Fale com um administrador da clínica se precisar dele.";

const GENDER_LABELS: Record<Gender, string> = {
  male: "Masculino",
  female: "Feminino",
  other: "Outro",
};

export function ClientProfile({ clientId }: Readonly<{ clientId: string }>) {
  const canEdit = useCan("patients.edit");
  const canRemove = useCan("patients.delete");
  const canViewRecord = useCan("medical-records.view");
  const canViewRecommendations = useCan("analytics.view");
  const [editOpen, setEditOpen] = useState(false);
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const { data, isLoading, isError, error, isFetching, refetch } = useClient(clientId);
  const { data: appointments } = useClientAppointments(clientId);
  const summary = useClientSummary(clientId);
  const client = data?.data;

  if (isLoading) {
    return (
      <ProfileFallback>
        <LuxListSkeleton label="Carregando o paciente" rows={3} />
      </ProfileFallback>
    );
  }
  if (isError && !(error instanceof ClientNotFoundError)) {
    return (
      <ProfileFallback>
        {isAccessDenied(error) ? (
          <AccessDeniedNotice error={error} message={ACCESS_DENIED_MESSAGE} />
        ) : (
          <LuxLoadFailed
            title="Não foi possível carregar o paciente"
            action={<LuxRetryButton isFetching={isFetching} onRetry={refetch} />}
          />
        )}
      </ProfileFallback>
    );
  }
  if (!client) {
    return (
      <ProfileFallback>
        <LuxEmptyState
          icon={<UserX className="size-6" />}
          title="Paciente não encontrado"
          message="Ele pode não existir nesta clínica ou não estar entre os pacientes que você já atendeu."
        />
      </ProfileFallback>
    );
  }

  return (
    <div className="space-y-6">
      <BackToPatients />

      <LuxPatientIdentityCard
        client={client}
        summary={summary}
        actions={
          <>
            {canViewRecord && (
              <Button asChild size="sm">
                <Link href={`/patients/${client.id}/records`}>
                  <FileText className="size-4" />
                  Abrir prontuário
                </Link>
              </Button>
            )}
            {canViewRecommendations && (
              <Button asChild variant="outline" size="sm">
                <Link href={`/analytics?client=${encodeURIComponent(client.id)}`}>
                  <Sparkles className="size-4" />
                  Ver recomendações
                </Link>
              </Button>
            )}
            {canEdit && (
              <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
                <Pencil className="size-4" />
                Editar
              </Button>
            )}
            {canRemove && client.is_active && (
              <Button variant="destructive" size="sm" onClick={() => setDeactivateOpen(true)}>
                <Ban className="size-4" />
                Inativar
              </Button>
            )}
            {canRemove && !client.is_active && (
              <Button variant="destructive" size="sm" onClick={() => setDeleteOpen(true)}>
                <Trash2 className="size-4" />
                Excluir paciente
              </Button>
            )}
            {canRemove && client.is_active && (
              <p className="w-0 min-w-full text-caption">Inative o paciente para poder excluí-lo.</p>
            )}
          </>
        }
      />

      <Tabs defaultValue="data" variant="underline">
        <TabsList aria-label="Dados e agendamentos do paciente">
          <TabsTrigger value="data">Dados cadastrais</TabsTrigger>
          <TabsTrigger value="appointments">
            Agendamentos
            {appointments && <span className="lux-num ml-1.5">{appointments.meta.total}</span>}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="data" className="pt-5">
          <ClientDataView client={client} />
        </TabsContent>
        <TabsContent value="appointments" className="pt-5">
          <ClientAppointmentsTab clientId={client.id} />
        </TabsContent>
      </Tabs>

      {canEdit && <ClientFormDrawer open={editOpen} onOpenChange={setEditOpen} client={client} />}
      {deactivateOpen && (
        <ConfirmDeactivateClientDialog client={client} onClose={() => setDeactivateOpen(false)} />
      )}
      {deleteOpen && (
        <ConfirmDeleteClientDialog client={client} onClose={() => setDeleteOpen(false)} />
      )}
    </div>
  );
}

function ClientDataView({ client }: Readonly<{ client: Client }>) {
  const birth = client.birth_date
    ? `${formatDate(client.birth_date)}${client.age !== null ? ` · ${client.age} anos` : ""}`
    : client.age !== null
      ? `${client.age} anos`
      : "—";

  return (
    <div className="grid max-w-2xl grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
      <InfoRow label="Nome completo" value={client.full_name} />
      <InfoRow label="CPF" value={client.cpf ?? "—"} />
      <InfoRow label="Nascimento" value={birth} />
      <InfoRow label="Gênero" value={client.gender ? GENDER_LABELS[client.gender] : "—"} />
      <InfoRow label="Telefone" value={client.phone ?? "—"} />
      <InfoRow label="E-mail" value={client.email ?? "—"} />
      {client.guardian_name && <InfoRow label="Responsável" value={client.guardian_name} />}
      {client.guardian_cpf && <InfoRow label="CPF do responsável" value={client.guardian_cpf} />}
      <div className="sm:col-span-2">
        <InfoRow label="Observações" value={client.notes ?? "—"} />
      </div>
    </div>
  );
}

function BackToPatients() {
  return (
    <Link
      href="/patients"
      className="inline-flex items-center gap-1.5 text-body-sm text-neutral-600 hover:text-neutral-800 pointer-coarse:min-h-11"
    >
      <ArrowLeft className="size-4" />
      Voltar para pacientes
    </Link>
  );
}

function ProfileFallback({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="space-y-6">
      <BackToPatients />
      <h1 className="text-h1">Paciente</h1>
      {children}
    </div>
  );
}

function InfoRow({ label, value }: Readonly<{ label: string; value: string }>) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-h3">{label}</span>
      <span className="text-body-sm text-neutral-800 wrap-anywhere">{value}</span>
    </div>
  );
}
