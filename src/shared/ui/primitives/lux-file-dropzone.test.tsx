import { render, screen } from "@testing-library/react";
import { LuxFileDropzone } from "./lux-file-dropzone";

describe("LuxFileDropzone", () => {
  it("mostra o anel de foco do app, e não o tom primary-400, quando o campo de arquivo recebe foco", () => {
    render(<LuxFileDropzone onFiles={jest.fn()} label="Enviar fotos" />);

    const dropzone = screen.getByText("Enviar fotos").closest("label") as HTMLElement;
    expect(dropzone).toHaveClass("focus-within:ring-2", "focus-within:ring-ring");
    expect(dropzone.className).not.toContain("ring-primary-400");
  });
});
