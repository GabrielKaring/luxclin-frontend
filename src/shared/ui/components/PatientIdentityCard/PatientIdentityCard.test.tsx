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
      <LuxPatientIdentityCard
        client={CLIENT}
        summary={{ isLoading: true, isError: false }}
      />,
    );

    expect(screen.getByText(LONG_EMAIL)).toHaveClass("break-all");
  });

  it("reserva à coluna do nome uma base de largura a partir do sm, sem impedir que ela encolha", () => {
    renderWithProviders(
      <LuxPatientIdentityCard
        client={CLIENT}
        summary={{ isLoading: true, isError: false }}
      />,
    );

    const nameColumn = screen.getByRole("heading", { name: "Maria Aparecida" })
      .parentElement?.parentElement;
    expect(nameColumn).toHaveClass("min-w-0", "flex-1", "sm:basis-64");
  });

  it("limita a caixa de ações à largura do cartão", () => {
    renderWithProviders(
      <LuxPatientIdentityCard
        client={CLIENT}
        summary={{ isLoading: true, isError: false }}
        actions={<button type="button">Editar</button>}
      />,
    );

    expect(
      screen.getByRole("button", { name: "Editar" }).parentElement,
    ).toHaveClass("max-w-full");
  });
});
