import { screen } from "@testing-library/react";
import type { Client } from "@/shared/types/client";
import { renderWithProviders } from "../../../../../tests/support/render";
import { LuxPatientIdentityCard } from ".";

const LONG_EMAIL = "maria.aparecida.dos.santos.oliveira@clinicaexemplo.com.br";

const CLIENT: Client = {
  id: "c1",
  full_name: "Maria Aparecida",
  cpf: null,
  phone: null,
  email: LONG_EMAIL,
  birth_date: null,
  age: null,
  gender: null,
  notes: null,
  guardian_name: null,
  guardian_cpf: null,
  is_active: true,
  is_vip: false,
  created_at: "2026-10-01T10:00:00Z",
  updated_at: "2026-10-01T10:00:00Z",
};

describe("LuxPatientIdentityCard", () => {
  it("quebra o e-mail longo do paciente em qualquer ponto para caber no cartão", () => {
    renderWithProviders(
      <LuxPatientIdentityCard client={CLIENT} summary={{ isLoading: true, isError: false }} />,
    );

    expect(screen.getByText(LONG_EMAIL)).toHaveClass("break-all");
  });
});
