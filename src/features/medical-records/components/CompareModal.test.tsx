import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComparisonSession, RecordPhoto, TimelineEntry } from "@/shared/types/medicalRecord";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { PatientTimeline } from "./PatientTimeline";

function photo(id: string, type: RecordPhoto["type"]): RecordPhoto {
  return {
    id,
    type,
    url: `https://s3.test/${id}.jpg`,
    thumbnail_url: `https://s3.test/${id}-thumb.jpg`,
    created_at: "2026-10-12T15:30:00Z",
  };
}

function entry(id: string, date: string): TimelineEntry {
  return {
    id,
    appointment_id: `a-${id}`,
    date,
    procedure_name: "Botox",
    professional_name: "Bruna",
    notes_summary: null,
    notes: "",
    skin_observations: [],
    applied_products: [],
    status: "finalized",
  };
}

const earlier: ComparisonSession = {
  id: "s1",
  date: "2026-09-01T15:00:00Z",
  procedure_name: "Botox",
  professional_name: "Bruna",
  before_photos: [photo("s1-antes-1", "before"), photo("s1-antes-2", "before")],
  after_photos: [photo("s1-depois-1", "after")],
};

const later: ComparisonSession = {
  id: "s2",
  date: "2026-10-12T15:00:00Z",
  procedure_name: "Botox",
  professional_name: "Bruna",
  before_photos: [photo("s2-antes-1", "before"), photo("s2-antes-2", "before")],
  after_photos: [photo("s2-depois-1", "after")],
};

function serve() {
  mockFetch([
    {
      path: "/api/v1/clients/c1/timeline",
      body: {
        data: [entry("s2", later.date), entry("s1", earlier.date)],
        meta: { current_page: 1, last_page: 1, total: 2 },
      },
    },
    {
      path: "/api/v1/clients/c1/compare?session_a=s1&session_b=s2",
      body: { data: { session_a: earlier, session_b: later } },
    },
  ]);
}

async function openCompare(user: ReturnType<typeof userEvent.setup>) {
  renderWithProviders(<PatientTimeline patientId="c1" />);
  await user.click(await screen.findByRole("checkbox", { name: "Selecionar sessão de 01/09/2026 para comparar" }));
  await user.click(screen.getByRole("checkbox", { name: "Selecionar sessão de 12/10/2026 para comparar" }));
  await user.click(screen.getByRole("button", { name: /Comparar sessões/ }));
  const dialog = screen.getByRole("dialog", { name: "Comparar evolução" });
  await within(dialog).findByRole("region", { name: "Botox em 01/09/2026" });
  return dialog;
}

function pane(date: string) {
  return screen.getByRole("region", { name: `Botox em ${date}` });
}

function shownPhoto(date: string) {
  return within(pane(date)).getByRole("img");
}

describe("comparador de sessões", () => {
  it("mostra as duas sessões sobre fundo escuro, com a data em cada foto, empilhadas no celular sem encolher a altura das fotos e lado a lado do md em diante", async () => {
    serve();
    const user = userEvent.setup();
    const dialog = await openCompare(user);

    expect(dialog).toHaveClass("bg-ink");
    expect(within(pane("01/09/2026")).getByRole("figure")).toHaveTextContent("01/09/2026");
    expect(within(pane("12/10/2026")).getByRole("figure")).toHaveTextContent("12/10/2026");
    expect(shownPhoto("01/09/2026")).toHaveAttribute("src", "https://s3.test/s1-antes-1.jpg");
    expect(shownPhoto("12/10/2026")).toHaveAttribute("src", "https://s3.test/s2-antes-1.jpg");

    const grid = pane("01/09/2026").parentElement!;
    expect(grid).toContainElement(pane("12/10/2026"));
    expect(grid).toHaveClass("grid-cols-1", "md:grid-cols-2");
    for (const box of [grid, grid.parentElement!]) {
      expect(box).toHaveClass("md:min-h-0");
      expect(box).not.toHaveClass("min-h-0");
    }
  });

  it("as setas trocam a foto só do lado focado e param nas pontas com o botão da ponta desabilitado", async () => {
    serve();
    const user = userEvent.setup();
    await openCompare(user);

    within(pane("01/09/2026")).getByRole("button", { name: /^Ampliar foto antes 1/ }).focus();
    await user.keyboard("{ArrowRight}");

    expect(shownPhoto("01/09/2026")).toHaveAttribute("src", "https://s3.test/s1-antes-2.jpg");
    expect(within(pane("01/09/2026")).getByText("Foto 2 de 2")).toHaveAttribute("aria-live", "polite");
    expect(shownPhoto("12/10/2026")).toHaveAttribute("src", "https://s3.test/s2-antes-1.jpg");

    await user.keyboard("{ArrowRight}");

    expect(shownPhoto("01/09/2026")).toHaveAttribute("src", "https://s3.test/s1-antes-2.jpg");
    expect(within(pane("01/09/2026")).getByRole("button", { name: "Próxima foto, antes" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );

    await user.click(within(pane("01/09/2026")).getByRole("button", { name: "Foto anterior, antes" }));
    await user.click(within(pane("01/09/2026")).getByRole("button", { name: "Foto anterior, antes" }));

    expect(shownPhoto("01/09/2026")).toHaveAttribute("src", "https://s3.test/s1-antes-1.jpg");
    expect(within(pane("01/09/2026")).getByRole("button", { name: "Foto anterior, antes" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });

  it.each([
    ["Alt", { altKey: true }],
    ["Ctrl", { ctrlKey: true }],
    ["Meta", { metaKey: true }],
    ["Shift", { shiftKey: true }],
  ])("seta com %s pressionado não troca a foto e deixa o atalho do sistema seguir", async (_, modifier) => {
    serve();
    const user = userEvent.setup();
    await openCompare(user);

    const photoButton = within(pane("01/09/2026")).getByRole("button", { name: /^Ampliar foto antes 1/ });
    photoButton.focus();
    const notPrevented = fireEvent.keyDown(photoButton, { key: "ArrowRight", ...modifier });

    expect(notPrevented).toBe(true);
    expect(shownPhoto("01/09/2026")).toHaveAttribute("src", "https://s3.test/s1-antes-1.jpg");
    expect(within(pane("01/09/2026")).getByText("Foto 1 de 2")).toBeInTheDocument();
  });

  it("com o foco fora dos painéis, as setas não trocam foto nenhuma", async () => {
    serve();
    const user = userEvent.setup();
    const dialog = await openCompare(user);

    within(dialog).getByRole("button", { name: "Fechar" }).focus();
    await user.keyboard("{ArrowRight}");

    expect(shownPhoto("01/09/2026")).toHaveAttribute("src", "https://s3.test/s1-antes-1.jpg");
    expect(shownPhoto("12/10/2026")).toHaveAttribute("src", "https://s3.test/s2-antes-1.jpg");
  });

  it("trocar de aba e voltar mostra de novo a primeira foto do momento", async () => {
    serve();
    const user = userEvent.setup();
    await openCompare(user);

    await user.click(within(pane("01/09/2026")).getByRole("button", { name: "Próxima foto, antes" }));
    await user.click(within(pane("01/09/2026")).getByRole("tab", { name: "Depois" }));

    expect(shownPhoto("01/09/2026")).toHaveAttribute("src", "https://s3.test/s1-depois-1.jpg");

    await user.click(within(pane("01/09/2026")).getByRole("tab", { name: "Antes" }));

    expect(shownPhoto("01/09/2026")).toHaveAttribute("src", "https://s3.test/s1-antes-1.jpg");
    expect(within(pane("01/09/2026")).getByText("Foto 1 de 2")).toBeInTheDocument();
  });

  it("Esc fecha só a ampliada e devolve o foco à foto; o segundo Esc fecha o comparador e devolve o foco ao botão de comparar", async () => {
    serve();
    const user = userEvent.setup();
    await openCompare(user);

    const photoButton = within(pane("12/10/2026")).getByRole("button", { name: /^Ampliar foto antes 1/ });
    await user.click(photoButton);
    expect(screen.getByRole("dialog", { name: "Foto antes 1 da sessão de 12/10/2026" })).toBeInTheDocument();

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog", { name: "Foto antes 1 da sessão de 12/10/2026" })).not.toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Comparar evolução" })).toBeInTheDocument();
    expect(photoButton).toHaveFocus();

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog", { name: "Comparar evolução" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Comparar sessões/ })).toHaveFocus();
  });
});
