import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { renderWithProviders } from "../../../../tests/support/render";
import { bigFile, failDrawing, restoreImageDecoding, stubImageDecoding } from "../../../../tests/support/image";
import { installFakeXhr, restoreXhr, type SentXhr, type XhrReply } from "../../../../tests/support/xhr";
import { toast } from "sonner";
import { ClinicBillingProvider } from "@/shared/providers/clinic-billing-provider";
import type { RecordPhoto } from "@/shared/types/medicalRecord";
import { PhotoUploader } from "./PhotoUploader";

const warning = jest.fn();

jest.mock("sonner", () => ({
  toast: {
    warning: (...args: unknown[]) => warning(...args),
    error: jest.fn(),
    success: jest.fn(),
  },
}));

const UPLOAD_URL = "/api/proxy/api/v1/appointments/a1/records/r1/photos";
const SAVED_AFTER_PHOTO: RecordPhoto = {
  id: "p1",
  type: "after",
  url: "/photos/p1.jpg",
  thumbnail_url: "/photos/p1-thumb.jpg",
  created_at: "2026-10-12T15:30:00Z",
};
const UNREADABLE_MESSAGE = "Não foi possível ler esta foto. Envie em JPEG ou PNG.";

let reply: XhrReply;
let sentForms: SentXhr[];

function renderUploader() {
  const user = userEvent.setup();
  const { container } = renderWithProviders(<PhotoUploader appointmentId="a1" recordId="r1" type="before" />);
  const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
  return { user, input, pick: (...files: File[]) => user.upload(input, files) };
}

function previewOf(position: number): HTMLElement {
  return screen.getByRole("button", { name: `Remover foto ${position}` }).parentElement!;
}

beforeEach(() => {
  warning.mockClear();
  jest.mocked(toast.error).mockClear();
  reply = { status: 201 };
  sentForms = installFakeXhr(({ method, url }) => (method === "POST" && url === UPLOAD_URL ? reply : { status: 404 }));
});

afterEach(() => restoreImageDecoding());

afterAll(() => restoreXhr());

describe("PhotoUploader", () => {
  it.each(["image/heic", ""])(
    "aceita a foto HEIC do celular (tipo %p) sem forçar a câmera e a envia regravada em JPEG",
    async (type) => {
      stubImageDecoding("bitmap");
      const { user, input, pick } = renderUploader();

      expect(input).not.toHaveAttribute("capture");
      await pick(bigFile("IMG_0010.heic", 1_500_000, type));
      await user.click(await screen.findByRole("button", { name: "Enviar 1 foto(s)" }));

      await waitFor(() => expect(sentForms).toHaveLength(1));
      const [sent] = sentForms[0].form.getAll("photos[]") as File[];
      expect([sent.name, sent.type]).toEqual(["IMG_0010.jpg", "image/jpeg"]);
    },
  );

  it("mostra a pré-visualização da foto escolhida direto da URL local do arquivo, sem passar pelo otimizador", async () => {
    stubImageDecoding("bitmap");
    const { pick } = renderUploader();

    await pick(bigFile("IMG_0020.jpg", 500_000));
    await screen.findByRole("button", { name: "Remover foto 1" });

    const preview = within(previewOf(1)).getByRole("img", { name: "pré-visualização" });
    const localUrls = jest.mocked(URL.createObjectURL).mock.results.map((result) => result.value);
    expect(localUrls).toContain(preview.getAttribute("src"));
  });

  it("descarta só a foto que o navegador não lê, dizendo qual, e mantém as outras prontas para enviar", async () => {
    stubImageDecoding("bitmap", undefined, { unreadableNames: ["IMG_0012.jpg"] });
    const { pick } = renderUploader();

    await pick(bigFile("IMG_0011.jpg", 500_000), bigFile("IMG_0012.jpg", 500_000), bigFile("IMG_0013.jpg", 500_000));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(`IMG_0012.jpg — ${UNREADABLE_MESSAGE}`);
    expect(alert).not.toHaveTextContent("IMG_0011.jpg");
    expect(screen.getByRole("button", { name: "Enviar 2 foto(s)" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Remover foto 3" })).not.toBeInTheDocument();
  });

  it("pede para tentar de novo quando a foto abre mas a regravação falha no navegador", async () => {
    stubImageDecoding("bitmap");
    failDrawing();
    const { pick } = renderUploader();

    await pick(bigFile("IMG_0014.jpg", 500_000));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "IMG_0014.jpg — Não foi possível preparar a foto. Tente de novo.",
    );
    expect(screen.queryByRole("button", { name: /^Enviar/ })).not.toBeInTheDocument();
  });

  it("recusa com aviso o arquivo que não é imagem e mantém a imagem escolhida junto", async () => {
    stubImageDecoding("bitmap");
    renderUploader();

    fireEvent.drop(screen.getByText("Arraste imagens ou clique para selecionar"), {
      dataTransfer: {
        files: [new File(["%PDF"], "exame.pdf", { type: "application/pdf" }), bigFile("IMG_0015.jpg", 500_000)],
      },
    });

    expect(await screen.findByRole("button", { name: "Enviar 1 foto(s)" })).toBeInTheDocument();
    expect(warning).toHaveBeenCalledWith("Apenas imagens são aceitas.");
  });

  it("mostra o erro do servidor junto da foto que ele apontou e mantém o lote na fila para reenviar", async () => {
    stubImageDecoding("bitmap");
    reply = {
      status: 422,
      body: JSON.stringify({
        error: true,
        code: "VALIDATION_ERROR",
        message: "Os dados enviados são inválidos.",
        details: { "photos.1": ["A imagem photos.1 tem dimensões inválidas."] },
      }),
    };
    const { user, pick } = renderUploader();

    await pick(bigFile("IMG_0016.jpg", 500_000), bigFile("IMG_0017.jpg", 500_000));
    await user.click(await screen.findByRole("button", { name: "Enviar 2 foto(s)" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Os dados enviados são inválidos.");
    expect(within(previewOf(2)).getByText("A imagem photos.1 tem dimensões inválidas.")).toBeInTheDocument();
    expect(within(previewOf(1)).queryByText("A imagem photos.1 tem dimensões inválidas.")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Enviar novamente 2 foto(s)" })).toBeEnabled();
  });

  it("no 403 de clínica bloqueada mostra ao owner o toast com o caminho para reativar, sem o erro no formulário", async () => {
    stubImageDecoding("bitmap");
    reply = {
      status: 403,
      body: JSON.stringify({ error: true, code: "CLINIC_ACCESS_BLOCKED", message: "Bloqueada.", status: "blocked" }),
    };
    const user = userEvent.setup();
    const { container } = renderWithProviders(
      <ClinicBillingProvider billing={{ canManage: true, contactName: "Marta Ribeiro" }}>
        <PhotoUploader appointmentId="a1" recordId="r1" type="before" />
      </ClinicBillingProvider>,
    );

    await user.upload(container.querySelector<HTMLInputElement>('input[type="file"]')!, bigFile("IMG_0020.jpg", 500_000));
    await user.click(await screen.findByRole("button", { name: "Enviar 1 foto(s)" }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("O acesso da clínica está bloqueado.", expect.anything()));
    const [, options] = jest.mocked(toast.error).mock.calls[0] as [string, { action: ReactElement }];
    render(options.action);
    expect(screen.getByRole("link", { name: "Reativar" })).toHaveAttribute("href", "/billing/plans");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("aceita no máximo 10 fotos e nem prepara as excedentes", async () => {
    stubImageDecoding("bitmap");
    const { pick } = renderUploader();

    await pick(...Array.from({ length: 11 }, (_, i) => bigFile(`IMG_${100 + i}.jpg`, 500_000)));

    expect(await screen.findByRole("button", { name: "Enviar 10 foto(s)" })).toBeInTheDocument();
    expect(warning).toHaveBeenCalledWith("Máximo de 10 fotos por envio — as excedentes foram descartadas.");
    expect(globalThis.createImageBitmap).toHaveBeenCalledTimes(10);
  });

  it("indica que está comprimindo enquanto prepara as fotos escolhidas", async () => {
    stubImageDecoding("bitmap");
    const decode = globalThis.createImageBitmap as jest.Mock;
    const decoded = decode.getMockImplementation()!;
    let finishDecoding: () => void = () => {};
    decode.mockImplementation(
      (...args: unknown[]) => new Promise((resolve) => (finishDecoding = () => resolve(decoded(...args)))),
    );
    const { pick } = renderUploader();

    await pick(bigFile("IMG_0018.jpg", 500_000));
    expect(await screen.findByText("Comprimindo imagens…")).toBeInTheDocument();

    finishDecoding();
    expect(await screen.findByRole("button", { name: "Enviar 1 foto(s)" })).toBeInTheDocument();
    expect(screen.queryByText("Comprimindo imagens…")).not.toBeInTheDocument();
  });

  it.each([
    { saved: [], shown: true },
    { saved: [SAVED_AFTER_PHOTO], shown: false },
  ])("com $saved.length foto(s) salva(s), o aviso de nenhuma foto do tipo aparece = $shown", ({ saved, shown }) => {
    renderWithProviders(<PhotoUploader appointmentId="a1" recordId="r1" type="after" savedPhotos={saved} />);

    expect(screen.queryByText("Nenhuma foto de depois registrada") !== null).toBe(shown);
  });
});
