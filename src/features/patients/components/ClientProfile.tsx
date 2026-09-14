"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Pencil, Ban, UserX } from "lucide-react";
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
} from "@/shared/ui";
import { formatDate } from "@/shared/lib/utils";
import type { Client, Gender } from "@/shared/types/client";
import { useClient } from "../hooks/useClients";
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
  recordSlot,
}: Readonly<{
  clientId: string;
  canDeactivate: boolean;
  recordSlot?: React.ReactNode;
}>) {
  const [editOpen, setEditOpen] = useState(false);
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const { data, isLoading, isError, error, isFetching, refetch } = useClient(clientId);
  const client = data?.data;

  if (isLoading) return <LuxListSkeleton label="Carregando o paciente" rows={3} />;
  if (isError && !(error instanceof ClientNotFoundError)) {
    return (
      <LuxLoadFailed
        title="Não foi possível carregar o paciente"
        action={<LuxRetryButton isFetching={isFetching} onRetry={refetch} />}
      />
    );
  }
  if (!client) {
    return (
      <LuxEmptyState
        icon={<UserX className="size-6" />}
        title="Paciente não encontrado"
        message="Ele pode não existir nesta clínica ou não estar entre os pacientes que você já atendeu."
      />
    );
  }

  return (
    <div className="space-y-6">
      <Link
        href="/patients"
        className="inline-flex items-center gap-1.5 text-body-sm text-neutral-600 hover:text-neutral-800"
      >
        <ArrowLeft className="size-4" />
        Voltar para pacientes
      </Link>

      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <LuxAvatar name={client.full_name} size="lg" />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-h2">{client.full_name}</h1>
              {!client.is_active && <LuxBadge variant="danger">Inativo</LuxBadge>}
            </div>
            <p className="text-body-sm text-neutral-600">{client.cpf ?? "CPF não informado"}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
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

      <Tabs defaultValue="data" variant="underline">
        <TabsList>
          <TabsTrigger value="data">Dados Cadastrais</TabsTrigger>
          <TabsTrigger value="appointments">Agendamentos</TabsTrigger>
          {recordSlot && <TabsTrigger value="record">Histórico</TabsTrigger>}
        </TabsList>

        <TabsContent value="data" className="pt-5">
          <ClientDataView client={client} />
        </TabsContent>
        <TabsContent value="appointments" className="pt-5">
          <ClientAppointmentsTab clientId={client.id} />
        </TabsContent>
        {recordSlot && (
          <TabsContent value="record" className="pt-5">
            {recordSlot}
          </TabsContent>
        )}
      </Tabs>

      <ClientFormDrawer open={editOpen} onOpenChange={setEditOpen} client={client} />
      {deactivateOpen && (
        <ConfirmDeactivateClientDialog client={client} onClose={() => setDeactivateOpen(false)} />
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

function InfoRow({ label, value }: Readonly<{ label: string; value: string }>) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-h3">{label}</span>
      <span className="text-body-sm text-neutral-800">{value}</span>
    </div>
  );
}
