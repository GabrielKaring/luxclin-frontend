import type { QueryClient } from "@tanstack/react-query";
import { z } from "zod";

export const professionalProfileFields = {
  job_title: z
    .string()
    .trim()
    .min(1, "Função é obrigatória")
    .max(80, "Função deve ter no máximo 80 caracteres"),
  council_registration: z
    .string()
    .trim()
    .max(40, "Registro profissional deve ter no máximo 40 caracteres"),
  procedure_ids: z.array(z.string()),
};

export const professionalProfileSchema = z.object(professionalProfileFields);

export type ProfessionalProfileValues = z.input<typeof professionalProfileSchema>;

export function professionalProfilePayload(data: ProfessionalProfileValues) {
  return {
    job_title: data.job_title.trim(),
    council_registration: data.council_registration.trim() || null,
    procedure_ids: data.procedure_ids,
  };
}

export function invalidateTeamAndProcedures(queryClient: QueryClient) {
  queryClient.invalidateQueries({ queryKey: ["professionals"] });
  queryClient.invalidateQueries({ queryKey: ["procedures"] });
}
