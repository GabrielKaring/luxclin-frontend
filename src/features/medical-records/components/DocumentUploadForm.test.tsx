import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "../../../../tests/support/render";
import { bigFile, restoreImageDecoding, stubImageDecoding } from "../../../../tests/support/image";
import { DocumentUploadForm } from "./DocumentUploadForm";

const warning = jest.fn();
const error = jest.fn();

jest.mock("sonner", () => ({
  toast: {
    warning: (...args: unknown[]) => warning(...args),
    error: (...args: unknown[]) => error(...args),
    success: jest.fn(),
  },
}));

const NINE_MB = 9_000_000;

const SMALL_PHOTO_BYTES = 500_000;

const SLOW_DECODING_MS = 200;

async function renderForm() {
  const user = userEvent.setup();
  const { container } = renderWithProviders(<DocumentUploadForm patientId="p1" />);
  const input = () => container.querySelector<HTMLInputElement>('input[type="file"]')!;
  await waitFor(() => expect(input()).toBeEnabled());
  return (file: File) => user.upload(input(), file);
}

async function pickFile(file: File) {
  const pick = await renderForm();
  await pick(file);
}

function slowDecoding() {
  stubImageDecoding("bitmap");
  const decode = globalThis.createImageBitmap as jest.Mock;
  const decoded = decode.getMockImplementation()!;
  decode.mockImplementation(
    (...args: unknown[]) => new Promise((resolve) => setTimeout(() => resolve(decoded(...args)), SLOW_DECODING_MS)),
  );
}

beforeEach(() => {
  warning.mockClear();
  error.mockClear();
});

afterEach(() => restoreImageDecoding());

describe("DocumentUploadForm", () => {
  it("aceita a foto da câmera acima de 8 MB reduzida para JPEG em vez de recusar pelo tamanho", async () => {
    stubImageDecoding("bitmap");

    await pickFile(bigFile("IMG_0003.jpeg", NINE_MB));

    expect(await screen.findByText("IMG_0003.jpg")).toBeInTheDocument();
    expect(warning).not.toHaveBeenCalled();
  });

  it("regrava a foto JPEG pequena antes de selecioná-la, em vez de selecionar o original", async () => {
    stubImageDecoding("bitmap");

    await pickFile(bigFile("IMG_0007.jpeg", SMALL_PHOTO_BYTES));

    expect(await screen.findByText("IMG_0007.jpg")).toBeInTheDocument();
    expect(screen.queryByText("IMG_0007.jpeg")).not.toBeInTheDocument();
  });

  it("seleciona o PDF como veio, sem passar pela regravação de foto", async () => {
    stubImageDecoding("bitmap");

    await pickFile(new File(["%PDF"], "termo.pdf", { type: "application/pdf" }));

    expect(await screen.findByText("termo.pdf")).toBeInTheDocument();
    expect(globalThis.createImageBitmap).not.toHaveBeenCalled();
  });

  it("avisa só que a foto não abre neste navegador e não a seleciona", async () => {
    stubImageDecoding("unreadable");

    await pickFile(bigFile("IMG_0004.jpeg", SMALL_PHOTO_BYTES));

    await waitFor(() =>
      expect(warning).toHaveBeenCalledWith(
        'Não foi possível abrir a foto "IMG_0004.jpeg" neste navegador. Envie a foto em JPEG ou PNG.',
      ),
    );
    expect(warning).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: "Remover arquivo selecionado" })).not.toBeInTheDocument();
  });

  it("mostra Preparando a foto enquanto reduz e tira o aviso quando a foto fica pronta", async () => {
    slowDecoding();

    await pickFile(bigFile("IMG_0005.jpeg", NINE_MB));

    expect(screen.getByRole("status")).toHaveTextContent("Preparando a foto…");
    expect(await screen.findByText("IMG_0005.jpg")).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("mantém o arquivo escolhido por último quando a foto escolhida antes termina de reduzir depois dele", async () => {
    slowDecoding();
    const pick = await renderForm();

    await pick(bigFile("IMG_0005.jpeg", NINE_MB));
    await pick(new File(["%PDF"], "termo.pdf", { type: "application/pdf" }));
    await new Promise((resolve) => setTimeout(resolve, SLOW_DECODING_MS * 2));

    expect(screen.getByText("termo.pdf")).toBeInTheDocument();
    expect(screen.queryByText("IMG_0005.jpg")).not.toBeInTheDocument();
  });

  it("avisa com a mensagem genérica e não seleciona o original quando o navegador não entrega o canvas para regravar", async () => {
    stubImageDecoding("bitmap");
    HTMLCanvasElement.prototype.getContext = jest.fn(() => null) as unknown as typeof HTMLCanvasElement.prototype.getContext;

    await pickFile(bigFile("IMG_0006.jpeg", SMALL_PHOTO_BYTES));

    await waitFor(() => expect(error).toHaveBeenCalledWith("Não foi possível preparar a foto. Tente de novo."));
    expect(warning).not.toHaveBeenCalled();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Remover arquivo selecionado" })).not.toBeInTheDocument();
  });
});
