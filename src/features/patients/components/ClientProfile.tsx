"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Pencil, Ban, UserX, IdCard, Cake, Phone, Mail, FileText } from "lucide-react";
import {
  Button,
  LuxAvatar,
  LuxBadge,
  LuxEmptyState,
  LuxListSkeleton,
  LuxLoadFailed,
  LuxRetryButton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  avatarColor,
} from "@/shared/ui";
import { formatDate } from "@/shared/lib/utils";
import type { Client, Gender } from "@/shared/types/client";
import { useClient, useClientAppointments } from "../hooks/useClients";
import { ClientNotFoundError } from "../lib/errors";
import { ClientFormDrawer } from "./ClientFormDrawer";
import { ConfirmDeactivateClientDialog } from "./ConfirmDeactivateClientDialog";
import { ClientAppointmentsTab } from "./ClientAppointmentsTab";

const GENDER_LABELS: Record<Gender, string> = {
  male: "Masculino",
  female: "Feminino",
  other: "Outro",
};

export function ClientProfile({
  clientId,
  canDeactivate,
  canViewRecord,
}: Readonly<{
  clientId: string;
  canDeactivate: boolean;
  canViewRecord: boolean;
}>) {
  const [editOpen, setEditOpen] = useState(false);
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const { data, isLoading, isError, error, isFetching, refetch } = useClient(clientId);
  const { data: appointments } = useClientAppointments(clientId);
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
        <LuxLoadFailed
          title="Não foi possível carregar o paciente"
          action={<LuxRetryButton isFetching={isFetching} onRetry={refetch} />}
        />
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

      <div className="rounded-lg border border-neutral-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start gap-5">
          <LuxAvatar name={client.full_name} size="xl" color={avatarColor(client.full_name)} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h1 className="text-h1">{client.full_name}</h1>
              {!client.is_active && <LuxBadge variant="danger">Inativo</LuxBadge>}
            </div>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-body-sm text-neutral-600">
              <Meta icon={<IdCard className="size-4" />} value={client.cpf ?? "CPF não informado"} />
              <Meta
                icon={<Cake className="size-4" />}
                value={client.age !== null ? `${client.age} anos` : "Idade não informada"}
              />
              <Meta
                icon={<Phone className="size-4" />}
                value={client.phone ?? "Telefone não informado"}
              />
              {client.email && <Meta icon={<Mail className="size-4" />} value={client.email} />}
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {canViewRecord && (
              <Button asChild size="sm">
                <Link href={`/patients/${client.id}/records`}>
                  <FileText className="size-4" />
                  Abrir prontuário
                </Link>
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
              <Pencil className="size-4" />
              Editar
            </Button>
            {canDeactivate && client.is_active && (
              <Button variant="destructive" size="sm" onClick={() => setDeactivateOpen(true)}>
                <Ban className="size-4" />
                Inativar
              </Button>
            )}
          </div>
        </div>
      </div>

      <Tabs defaultValue="data" variant="underline">
        <TabsList aria-label="Dados e agendamentos do paciente">
          <TabsTrigger value="data">Dados Cadastrais</TabsTrigger>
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

      <ClientFormDrawer open={editOpen} onOpenChange={setEditOpen} client={client} />
      {deactivateOpen && (
        <ConfirmDeactivateClientDialog client={client} onClose={() => setDeactivateOpen(false)} />
      )}
    </div>
  );
}

function Meta({ icon, value }: Readonly<{ icon: React.ReactNode; value: string }>) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {icon}
      {value}
    </span>
  );
}

function ClientDataView({ client }: Readonly<{ client: Client }>) {
  const birth = client.birth_date
    ? `${formatDate(client.birth_date)}${client.age !== null ? ` · ${client.age} anos` : ""}`
    : client.age !== null
      ? `${client.age} anos`
      : "—";

  return (
    <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2 max-w-2xl">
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
      className="inline-flex items-center gap-1.5 text-body-sm text-neutral-600 hover:text-neutral-800"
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
      <span className="text-body-sm text-neutral-800">{value}</span>
    </div>
  );
}
