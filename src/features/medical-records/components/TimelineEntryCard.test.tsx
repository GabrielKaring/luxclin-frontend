import { screen } from "@testing-library/react";
import { renderWithProviders } from "../../../../tests/support/render";
import type { TimelineEntry } from "@/shared/types/medicalRecord";
import { TimelineEntryCard } from "./TimelineEntryCard";

const ENTRY: TimelineEntry = {
  id: "entry-1",
  appointment_id: "appointment-1",
  date: "2026-09-10T14:00:00Z",
  procedure_name: "Limpeza de pele",
  professional_name: null,
  notes_summary: null,
  notes: "",
  skin_observations: [],
  applied_products: [],
  status: "finalized",
};

function renderCard(selected: boolean) {
  renderWithProviders(
    <TimelineEntryCard entry={ENTRY} selected={selected} selectionDisabled={false} onSelectedChange={jest.fn()} />,
  );
  return screen.getByRole("article");
}

describe("TimelineEntryCard na seleção para comparar", () => {
  it("destaca a sessão selecionada com fundo blush e contorno da marca no lugar do fundo de card", () => {
    const card = renderCard(true);
    expect(card).toHaveClass("bg-blush", "ring-1", "ring-brand");
    expect(card).not.toHaveClass("bg-surface");
  });

  it("mantém a sessão não selecionada no fundo de card, sem contorno", () => {
    const card = renderCard(false);
    expect(card).toHaveClass("bg-surface");
    expect(card).not.toHaveClass("ring-brand");
  });
});

describe("TimelineEntryCard com rascunho sem evolução", () => {
  it("mostra que a evolução ainda não foi registrada quando a sessão vem com notes nulo", () => {
    renderWithProviders(
      <TimelineEntryCard
        entry={{ ...ENTRY, status: "draft", notes: null, notes_summary: null }}
        selected={false}
        selectionDisabled={false}
        onSelectedChange={jest.fn()}
      />,
    );

    expect(screen.getByText("Evolução ainda não registrada")).toBeInTheDocument();
    expect(screen.getByText("Limpeza de pele")).toBeInTheDocument();
  });
});
