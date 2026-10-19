import { tourSteps } from "./steps";

const ALL_AREAS = [
  "dashboard.view",
  "appointments.view-all",
  "patients.view",
  "settings.manage-services",
  "financial.view-reports",
  "professionals.view",
  "resources.manage",
  "analytics.view",
  "settings.view-clinic",
];

describe("tourSteps", () => {
  it("percorre a configuração antes da operação e termina no Ajuda para quem vê todas as áreas", () => {
    expect(tourSteps(ALL_AREAS, { usesCommission: true }).map((step) => step.target)).toEqual([
      "/settings",
      "/professionals",
      "/rooms",
      "/procedures",
      "/patients",
      "/appointments",
      "/dashboard",
      "/financial",
      "/analytics",
      "help",
    ]);
  });

  it("deixa fora do tour as áreas que o menu esconde do papel", () => {
    const steps = tourSteps(["appointments.view-own", "patients.view", "financial.view-own-commissions"], {
      usesCommission: false,
    });

    expect(steps.map((step) => step.target)).toEqual(["/settings", "/patients", "/dashboard", "help"]);
  });

  it("fala da seção Clínica em Configurações só para quem pode ver a clínica", () => {
    const [withClinic] = tourSteps(["settings.view-clinic"]);
    const [withoutClinic] = tourSteps([]);

    expect(withClinic.description).toMatch(/seção Clínica/);
    expect(withoutClinic.description).not.toMatch(/Clínica/);
  });

  it("explica no passo Pacientes que ele vem antes da Agenda porque o agendamento escolhe um paciente cadastrado", () => {
    const patients = tourSteps(["patients.view"]).find((step) => step.target === "/patients");

    expect(patients?.description).toBe(
      "Cadastre e consulte os pacientes atendidos pela clínica. Vem antes da Agenda porque o agendamento escolhe um paciente já cadastrado.",
    );
  });

  it.each([
    { label: "Comissões", permissions: ["financial.view-own-commissions"], usesCommission: true, text: /comiss/i },
    { label: "Financeiro", permissions: ["financial.view-reports"], usesCommission: false, text: /faturamento/i },
  ])("apresenta a área financeira como $label conforme o rótulo do menu", ({ label, permissions, usesCommission, text }) => {
    const financial = tourSteps(permissions, { usesCommission }).find((step) => step.target === "/financial");

    expect(financial?.title).toBe(label);
    expect(financial?.description).toMatch(text);
  });
});
