import { render } from "@testing-library/react";
import { LuxStatusBadge, type AppointmentStatus } from ".";

const statuses: { status: AppointmentStatus; label: string; icon: string }[] = [
  { status: "scheduled", label: "Pendente", icon: "svg.lucide-clock" },
  { status: "confirmed", label: "Confirmado", icon: "svg.lucide-check" },
  { status: "in_progress", label: "Em atendimento", icon: ".lux-pulse" },
  { status: "completed", label: "Concluído", icon: "svg.lucide-check-check" },
  { status: "cancelled", label: "Cancelado", icon: "svg" },
  { status: "no_show", label: "Falta", icon: "svg.lucide-triangle-alert" },
];

function renderBadge(status: AppointmentStatus) {
  const { container } = render(<LuxStatusBadge status={status} />);
  const badge = container.firstElementChild as HTMLElement;
  const icon = badge.querySelector('[aria-hidden="true"]');
  return { badge, icon };
}

describe("LuxStatusBadge", () => {
  it.each(statuses)(
    "no status $status mostra o texto $label ao lado de um ícone escondido do leitor de tela",
    ({ status, label, icon }) => {
      const rendered = renderBadge(status);

      expect(rendered.badge).toHaveTextContent(new RegExp(`^${label}$`));
      expect(rendered.icon).not.toBeNull();
      expect(rendered.icon!.matches(icon) || rendered.icon!.querySelector(icon)).toBeTruthy();
    },
  );

  it("dá a cada status um rótulo e um ícone que nenhum outro status usa", () => {
    const rendered = statuses.map(({ status }) => renderBadge(status));
    const labels = rendered.map(({ badge }) => badge.textContent);
    const icons = rendered.map(({ icon }) => icon!.outerHTML);

    expect(new Set(labels).size).toBe(statuses.length);
    expect(new Set(icons).size).toBe(statuses.length);
  });

  it("trata status desconhecido como Pendente, com o tom do pendente", () => {
    const unknown = renderBadge("rescheduled" as AppointmentStatus);
    const pending = renderBadge("scheduled");

    expect(unknown.badge).toHaveTextContent(/^Pendente$/);
    expect(unknown.badge.className).toBe(pending.badge.className);
  });

  it.each([
    { status: "cancelled" as const, slug: "cancelled" },
    { status: "in_progress" as const, slug: "in-progress" },
  ])("no status $status, sobre fundo tingido troca o fundo do estado por surface sem hachura e mantém o texto no tom do estado", ({ status, slug }) => {
    const tinted = render(<LuxStatusBadge status={status} />).container.firstElementChild!;
    const onTint = render(<LuxStatusBadge status={status} onTint />).container.firstElementChild!;

    expect(tinted).toHaveClass(`bg-status-${slug}-bg`, `text-status-${slug}-fg`);
    expect(tinted).not.toHaveClass("bg-surface");
    expect(onTint).toHaveClass("bg-surface", `text-status-${slug}-fg`);
    expect(onTint).not.toHaveClass(`bg-status-${slug}-bg`);
    expect(onTint).not.toHaveClass("lux-hatch");
  });
});
