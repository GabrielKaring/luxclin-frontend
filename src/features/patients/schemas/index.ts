import { z } from "zod";

export const patientSchema = z.object({
  name:       z.string().min(2, "Nome deve ter no mínimo 2 caracteres"),
  email:      z.string().email("E-mail inválido").optional().or(z.literal("")),
  phone:      z.string().optional(),
  birth_date: z.string().optional(),
  cpf:        z.string().optional(),
  notes:      z.string().max(2000).optional(),
});

export type PatientSchema = z.infer<typeof patientSchema>;

const cpfRegex = /^\d{3}\.\d{3}\.\d{3}-\d{2}$/;
const phoneRegex = /^\(\d{2}\)\s?\d{4,5}-\d{4}$/;

export const novoPacienteSchema = z.object({
  nome:        z.string().min(2, "Nome deve ter no mínimo 2 caracteres"),
  cpf:         z.string().regex(cpfRegex, "CPF inválido (use 000.000.000-00)").optional().or(z.literal("")),
  nascimento:  z.string().optional(),
  telefone:    z.string().regex(phoneRegex, "Telefone inválido (use (00) 00000-0000)").optional().or(z.literal("")),
  genero:      z.enum(["masculino", "feminino", "outro", ""]).optional(),
  email:       z.string().email("E-mail inválido").optional().or(z.literal("")),
  origem:      z.string().optional(),
  observacoes: z.string().max(2000).optional(),
});

export type NovoPaciente = z.infer<typeof novoPacienteSchema>;
