import { render, screen } from "@testing-library/react";
import { normalizeClinicAccess, normalizeClinicBilling } from "@/shared/lib/billing/normalize";
import { accessBanner } from "../lib/accessBanner";
import { AccessBanner } from "./AccessBanner";

let currentPath = "/dashboard";
jest.mock("next/navigation", () => ({
  usePathname: () => currentPath,
}));

const PAST_DUE = {
  status: "past_due",
  trial_ends_at: null,
  deletion_at: null,
  current_period_end: "2026-10-11T14:17:57.000000Z",
  grace_ends_at: "2026-10-18T14:17:57.000000Z",
  blocked_at: "2026-11-17T14:17:57.000000Z",
};

const OWNER = { can_manage: true, contact_name: "José de Aguiar Dias" };
const RECEPTION = { can_manage: false, contact_name: "José de Aguiar Dias" };

function renderAt(path: string, billing: unknown) {
  currentPath = path;
  const banner = accessBanner(
    normalizeClinicAccess(PAST_DUE),
    normalizeClinicBilling(billing),
    "America/Sao_Paulo",
  );
  return render(<AccessBanner banner={banner} />);
}

describe("aviso de acesso no shell", () => {
  it("fora da assinatura mostra ao owner a régua e o link para regularizar", () => {
    renderAt("/dashboard", OWNER);

    expect(screen.getByRole("status")).toHaveTextContent("Acesso total até 18/10/2026.");
    expect(screen.getByRole("link", { name: "Regularizar" })).toHaveAttribute("href", "/billing/plans");
  });

  it("fora da assinatura mostra à equipe com quem falar, sem link", () => {
    renderAt("/agenda", RECEPTION);

    expect(screen.getByRole("status")).toHaveTextContent("Fale com José de Aguiar Dias");
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it.each(["/billing", "/billing/return"])("some em %s, que já mostra a situação da assinatura", (path) => {
    const { container } = renderAt(path, OWNER);

    expect(container).toBeEmptyDOMElement();
  });

  it.each([
    { who: "ao owner", billing: OWNER },
    { who: "à equipe", billing: RECEPTION },
  ])("na tela de planos mostra $who só a situação e a régua, sem ação nem contato", ({ billing }) => {
    renderAt("/billing/plans", billing);

    const notice = screen.getByRole("status");
    expect(notice).toHaveTextContent("Acesso total até 18/10/2026.");
    expect(notice).not.toHaveTextContent("Fale com");
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
