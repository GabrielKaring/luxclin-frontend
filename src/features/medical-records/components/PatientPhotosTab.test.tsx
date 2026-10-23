import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { RecordPhoto, TimelineEntry } from "@/shared/types/medicalRecord";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { PatientPhotosTab } from "./PatientPhotosTab";

const TIMELINE_PATH = "/api/v1/clients/c1/timeline";

function photo(id: string, type: RecordPhoto["type"], created_at = "2026-10-12T15:30:00Z"): RecordPhoto {
  return {
    id,
    type,
    url: `https://s3.test/${id}.jpg`,
    thumbnail_url: `https://s3.test/${id}-thumb.jpg`,
    created_at,
  };
}

function entry(overrides: Partial<TimelineEntry> & Pick<TimelineEntry, "id" | "date">): TimelineEntry {
  return {
    appointment_id: `a-${overrides.id}`,
    procedure_name: "Limpeza de pele",
    professional_name: "Bruna",
    notes_summary: null,
    notes: "",
    skin_observations: [],
    applied_products: [],
    status: "finalized",
    can_add_photos: false,
    photos: [],
    ...overrides,
  };
}

const withoutAppointment = entry({
  id: "sem-agendamento",
  appointment_id: "",
  date: "2026-09-01T15:00:00Z",
  procedure_name: null,
  photos: [photo("antiga-antes", "before")],
});

const botoxSession = entry({
  id: "botox",
  date: "2026-10-12T15:00:00Z",
  procedure_name: "Botox",
  photos: [photo("antes-1", "before"), photo("antes-2", "before"), photo("depois-1", "after")],
});

const botoxSessionUploadedOutOfOrder = entry({
  ...botoxSession,
  photos: [
    photo("antes-2", "before", "2026-10-12T15:35:00Z"),
    photo("antes-1", "before", "2026-10-12T15:30:00Z"),
    photo("depois-2", "after", "2026-10-12T16:40:00Z"),
    photo("depois-1", "after", "2026-10-12T16:30:00Z"),
  ],
});

const latestWithoutPhotos = entry({ id: "retorno", date: "2026-10-15T15:00:00Z" });

function serveTimeline(entries: TimelineEntry[]) {
  return mockFetch([
    {
      path: TIMELINE_PATH,
      body: { data: entries, meta: { current_page: 1, last_page: 1, total: entries.length } },
    },
  ]);
}

async function highlight() {
  return (await screen.findByText("Última sessão com fotos")).closest<HTMLElement>("header")!.parentElement!;
}

describe("PatientPhotosTab", () => {
  it("abre com a última sessão com fotos em destaque no topo, com data, a primeira foto de antes e a última de depois, sem pedido além da linha do tempo", async () => {
    const calls = serveTimeline([withoutAppointment, latestWithoutPhotos, botoxSessionUploadedOutOfOrder]);

    renderWithProviders(<PatientPhotosTab patientId="c1" />);

    const card = await highlight();
    expect(within(card).getByRole("heading", { name: "Botox" })).toBeInTheDocument();
    expect(within(card).getByText("12/10/2026")).toBeInTheDocument();
    expect(within(card).getByAltText("Foto antes do atendimento de 12/10/2026")).toHaveAttribute(
      "src",
      "https://s3.test/antes-1.jpg",
    );
    expect(within(card).getByAltText("Foto depois do atendimento de 12/10/2026")).toHaveAttribute(
      "src",
      "https://s3.test/depois-2.jpg",
    );

    const firstSessionThumbnail = screen.getAllByRole("button", { name: /^Abrir fotos do atendimento/ })[0];
    expect(card.compareDocumentPosition(firstSessionThumbnail) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    expect(calls).toHaveLength(1);
    expect(calls[0].url).toContain(TIMELINE_PATH);
  });

  it("clicar na foto do destaque abre a foto ampliada, e fechá-la devolve o foco à foto", async () => {
    serveTimeline([botoxSession]);
    const user = userEvent.setup();
    renderWithProviders(<PatientPhotosTab patientId="c1" />);

    const highlightPhoto = await screen.findByRole("button", { name: "Ampliar foto depois, 12/10/2026" });
    await user.click(highlightPhoto);

    const lightbox = screen.getByRole("dialog", { name: "Foto depois do atendimento de 12/10/2026" });
    expect(within(lightbox).getByRole("img")).toHaveAttribute("src", "https://s3.test/depois-1.jpg");

    await user.keyboard("{Escape}");

    expect(lightbox).not.toBeInTheDocument();
    expect(highlightPhoto).toHaveFocus();
  });

  it("avisa no destaque o lado que a sessão não tem foto", async () => {
    serveTimeline([entry({ id: "so-depois", date: "2026-10-12T15:00:00Z", photos: [photo("depois-1", "after")] })]);

    renderWithProviders(<PatientPhotosTab patientId="c1" />);

    const card = await highlight();
    expect(within(card).getByText("Sem foto de antes nesta sessão")).toBeInTheDocument();
    expect(within(card).getByAltText("Foto depois do atendimento de 12/10/2026")).toBeInTheDocument();
  });

  it("sem foto em nenhum atendimento, mostra o vazio e nenhum destaque", async () => {
    serveTimeline([latestWithoutPhotos]);

    renderWithProviders(<PatientPhotosTab patientId="c1" />);

    expect(await screen.findByText("Nenhuma foto registrada ainda")).toBeInTheDocument();
    expect(screen.queryByText("Última sessão com fotos")).not.toBeInTheDocument();
  });

  it("as miniaturas das sessões têm 120px de lado e são nomeadas pela data do atendimento e pelo tipo da foto", async () => {
    serveTimeline([botoxSession]);

    renderWithProviders(<PatientPhotosTab patientId="c1" />);

    const thumbnail = await screen.findByRole("button", {
      name: "Abrir fotos do atendimento de 12/10/2026, foto antes 2",
    });
    expect(thumbnail).toHaveClass("size-30");
    expect(within(thumbnail).getByRole("img")).toHaveAttribute("src", "https://s3.test/antes-2-thumb.jpg");
  });

  it("a galeria da sessão separa Antes e Depois, nomeia cada foto e abre a ampliada da foto clicada", async () => {
    serveTimeline([botoxSession]);
    const user = userEvent.setup();
    renderWithProviders(<PatientPhotosTab patientId="c1" />);

    await user.click(
      await screen.findByRole("button", { name: "Abrir fotos do atendimento de 12/10/2026, foto depois 1" }),
    );

    const gallery = screen.getByRole("dialog", { name: "Botox" });
    expect(within(gallery).getByText("Fotos do atendimento de 12/10/2026")).toBeInTheDocument();
    expect(within(gallery).getByRole("heading", { name: "Antes" })).toBeInTheDocument();
    expect(within(gallery).getByRole("heading", { name: "Depois" })).toBeInTheDocument();
    expect(
      within(gallery)
        .getAllByRole("button", { name: /^Ampliar foto/ })
        .map((button) => button.getAttribute("aria-label")),
    ).toEqual(["Ampliar foto antes 1", "Ampliar foto antes 2", "Ampliar foto depois 1"]);
    expect(within(gallery).getByRole("heading", { name: "Antes" }).closest("section")!.parentElement).toHaveClass(
      "md:grid-cols-2",
    );

    await user.click(within(gallery).getByRole("button", { name: "Ampliar foto antes 2" }));

    const lightbox = screen.getByRole("dialog", { name: "Foto antes 2" });
    expect(within(lightbox).getByRole("img")).toHaveAttribute("src", "https://s3.test/antes-2.jpg");
  });

  it("a galeria de uma sessão só com fotos de depois fica em uma coluna", async () => {
    serveTimeline([entry({ id: "so-depois", date: "2026-10-12T15:00:00Z", photos: [photo("depois-1", "after")] })]);
    const user = userEvent.setup();
    renderWithProviders(<PatientPhotosTab patientId="c1" />);

    await user.click(
      await screen.findByRole("button", { name: "Abrir fotos do atendimento de 12/10/2026, foto depois 1" }),
    );

    const gallery = screen.getByRole("dialog", { name: "Limpeza de pele" });
    expect(within(gallery).getByRole("heading", { name: "Depois" }).closest("section")!.parentElement).not.toHaveClass(
      "md:grid-cols-2",
    );
  });

  it("Esc fecha primeiro a foto ampliada e depois a galeria, devolvendo o foco a quem abriu cada uma", async () => {
    serveTimeline([botoxSession]);
    const user = userEvent.setup();
    renderWithProviders(<PatientPhotosTab patientId="c1" />);

    const thumbnail = await screen.findByRole("button", {
      name: "Abrir fotos do atendimento de 12/10/2026, foto antes 1",
    });
    await user.click(thumbnail);
    const galleryPhoto = screen.getByRole("button", { name: "Ampliar foto antes 1" });
    await user.click(galleryPhoto);
    expect(screen.getByRole("dialog", { name: "Foto antes 1" })).toBeInTheDocument();

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog", { name: "Foto antes 1" })).not.toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Botox" })).toBeInTheDocument();
    expect(galleryPhoto).toHaveFocus();

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog", { name: "Botox" })).not.toBeInTheDocument();
    expect(thumbnail).toHaveFocus();
  });
});
