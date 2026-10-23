import { render, screen } from "@testing-library/react";
import { LuxSignedImage } from "./lux-signed-image";

describe("LuxSignedImage", () => {
  it("sem label, o botão não recebe aria-label e continua nomeado pelo texto alternativo da foto", () => {
    render(<LuxSignedImage src="https://s3.test/p1.jpg" alt="Foto antes 1" onClick={() => {}} />);

    const button = screen.getByRole("button", { name: "Foto antes 1" });
    expect(button).not.toHaveAttribute("aria-label");
  });

  it("sem onClick, aplica o imageClassName na própria imagem", () => {
    render(<LuxSignedImage src="https://s3.test/p1.jpg" alt="Foto antes 1" imageClassName="object-contain" />);

    expect(screen.getByRole("img", { name: "Foto antes 1" })).toHaveClass("object-contain");
  });
});
