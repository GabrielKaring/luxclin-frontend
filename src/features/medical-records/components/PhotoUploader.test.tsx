import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "../../../../tests/support/render";
import { bigFile, failDrawing, restoreImageDecoding, stubImageDecoding } from "../../../../tests/support/image";
import { PhotoUploader } from "./PhotoUploader";

afterEach(() => restoreImageDecoding());

async function sendBigPhoto(name: string) {
  const user = userEvent.setup();
  const { container } = renderWithProviders(<PhotoUploader appointmentId="a1" recordId="r1" type="before" />);

  await user.upload(container.querySelector<HTMLInputElement>('input[type="file"]')!, bigFile(name, 2_000_000));
  await user.click(screen.getByRole("button", { name: "Enviar 1 foto(s)" }));
}

describe("PhotoUploader", () => {
  it("avisa que a foto não abre neste navegador quando ela não pode ser decodificada para reduzir", async () => {
    stubImageDecoding("unreadable");

    await sendBigPhoto("IMG_0002.jpg");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      'Não foi possível abrir a foto "IMG_0002.jpg" neste navegador. Envie a foto em JPEG ou PNG.',
    );
  });

  it("pede para tentar de novo quando a foto abre mas a redução falha no navegador", async () => {
    stubImageDecoding("bitmap");
    failDrawing();

    await sendBigPhoto("IMG_0003.jpg");

    expect(await screen.findByRole("alert")).toHaveTextContent(/^Não foi possível preparar a foto\. Tente de novo\.$/);
  });
});
