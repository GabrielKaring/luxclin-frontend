import { render, screen } from "@testing-library/react";
import { LuxPhotoLightbox } from "./lux-photo-lightbox";

describe("LuxPhotoLightbox", () => {
  it("troca o anel de foco para o tom ink-text dentro do fundo escuro", () => {
    render(
      <LuxPhotoLightbox open onOpenChange={jest.fn()} src="https://s3.test/p1.jpg" alt="Foto antes 1" />,
    );

    expect(screen.getByRole("dialog")).toHaveClass("bg-neutral-900", "[--color-ring:var(--color-ink-text)]");
  });
});
