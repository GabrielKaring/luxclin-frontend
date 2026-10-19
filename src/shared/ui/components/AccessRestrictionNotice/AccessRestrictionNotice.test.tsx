import { render, screen } from "@testing-library/react";
import type { AccessRestriction } from "@/shared/lib/http-error";
import { ClinicBillingProvider } from "@/shared/providers/clinic-billing-provider";
import type { ClinicBilling } from "@/shared/types/billing";
import { AccessRestrictionNotice } from ".";

const OWNER: ClinicBilling = { canManage: true, contactName: "Emiliano Lucio Sales Neto" };
const TEAM: ClinicBilling = { canManage: false, contactName: "Emiliano Lucio Sales Neto" };
const PLAN: AccessRestriction = { kind: "plan", module: "financial", requiredPlan: "profissional" };
const BLOCKED: AccessRestriction = { kind: "blocked" };

function renderNotice(restriction: AccessRestriction, billing: ClinicBilling | null) {
  render(
    <ClinicBillingProvider billing={billing}>
      <AccessRestrictionNotice restriction={restriction} />
    </ClinicBillingProvider>,
  );
}

describe("AccessRestrictionNotice", () => {
  it.each([
    {
      caso: "plano para o owner: nome do plano exigido e link para os planos",
      restriction: PLAN,
      billing: OWNER,
      title: "Disponível no plano Profissional",
      text: /não faz parte do plano atual/,
      link: { name: "Ver planos", href: "/billing/plans" },
    },
    {
      caso: "plano para a equipe: fala com o responsável pelo nome, sem link",
      restriction: PLAN,
      billing: TEAM,
      title: "Disponível no plano Profissional",
      text: /Fale com Emiliano Lucio Sales Neto para mudar o plano/,
      link: null,
    },
    {
      caso: "bloqueio para o owner: link para reativar nos planos",
      restriction: BLOCKED,
      billing: OWNER,
      title: "O acesso da clínica está bloqueado",
      text: /Reative a assinatura/,
      link: { name: "Reativar", href: "/billing/plans" },
    },
    {
      caso: "bloqueio sem dados de cobrança: fala com o responsável pela clínica, sem link",
      restriction: BLOCKED,
      billing: null,
      title: "O acesso da clínica está bloqueado",
      text: /Fale com o responsável pela clínica para reativar a assinatura/,
      link: null,
    },
  ])("$caso", ({ restriction, billing, title, text, link }) => {
    renderNotice(restriction, billing);

    expect(screen.getByText(title)).toBeInTheDocument();
    expect(screen.getByText(text)).toBeInTheDocument();

    if (link) {
      expect(screen.getByRole("link", { name: link.name })).toHaveAttribute("href", link.href);
    } else {
      expect(screen.queryByRole("link")).not.toBeInTheDocument();
    }
  });
});
