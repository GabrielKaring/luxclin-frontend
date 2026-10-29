import { render, screen } from "@testing-library/react";
import PrivateTemplate from "./(private)/template";
import ClientPortalTemplate from "./(client)/portal/template";
import PublicTemplate from "./(public)/template";

describe("template dos grupos de rota", () => {
  it.each([
    { grupo: "painel", Template: PrivateTemplate },
    { grupo: "portal", Template: ClientPortalTemplate },
    { grupo: "telas públicas", Template: PublicTemplate },
  ])("o template do $grupo envolve a tela no conteúdo de rota animado", ({ Template }) => {
    render(
      <Template>
        <h1>Agenda</h1>
      </Template>,
    );

    expect(screen.getByRole("heading", { name: "Agenda" }).parentElement).toHaveAttribute(
      "data-slot",
      "route-content",
    );
  });
});
