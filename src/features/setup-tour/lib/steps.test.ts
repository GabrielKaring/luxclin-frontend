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

    expect(steps.map((step) => step.target)).toEqual(["/settings", "/patients", "/appointments", "/dashboard", "help"]);
  });

  it.each([
    {
      permissions: ["appointments.view-all", "appointments.view-own"],
      description:
        "Agende os atendimentos. A agenda usa tudo o que foi configurado antes: profissionais, salas, procedimentos e pacientes.",
    },
    {
      permissions: ["appointments.view-own"],
      description:
        "Veja os seus atendimentos no dia, na semana e no mês. A agenda mostra só os agendamentos marcados com você.",
    },
  ])("no passo Agenda só fala de agendar a quem vê a agenda da clínica $permissions", ({ permissions, description }) => {
    const agenda = tourSteps(permissions).find((step) => step.target === "/appointments");

    expect(agenda?.description).toBe(description);
  });

  it("fala da seção Clínica em Configurações só para quem pode ver a clínica", () => {
    const [withClinic] = tourSteps(["settings.view-clinic"]);
    const [withoutClinic] = tourSteps([]);

    expect(withClinic.description).toMatch(/seção Clínica/);
    expect(withoutClinic.description).not.toMatch(/Clínica/);
  });

  it.each([
    {
      permissions: ["users.view"],
      description:
        "Ajustes disponíveis para o seu perfil, como as preferências e a segurança da sua conta. Em Equipe você vê as pessoas da clínica e o papel de cada uma.",
    },
    {
      permissions: ["users.view", "users.manage"],
      description:
        "Ajustes disponíveis para o seu perfil, como as preferências e a segurança da sua conta. Em Equipe você convida as pessoas da clínica e escolhe o papel de cada uma.",
    },
    {
      permissions: ["settings.view-clinic", "settings.manage-team"],
      description:
        "Comece pela seção Clínica: confira os dados da clínica e salve. É de lá que a agenda tira o fuso e os horários de funcionamento. Em Permissões você define o que cada papel pode fazer.",
    },
  ])("soma ao passo Configurações a frase de Equipe ou de Permissões conforme a permissão $permissions", ({ permissions, description }) => {
    const [settings] = tourSteps(permissions);

    expect(settings.description).toBe(description);
  });

  it.each([
    {
      permissions: ["professionals.view"],
      description:
        "Veja a equipe que atende na clínica. Vem antes de Salas e Procedimentos porque o procedimento escolhe os profissionais habilitados.",
    },
    {
      permissions: ["professionals.view", "professionals.manage"],
      description:
        "Cadastre a equipe que atende na clínica. Vem antes de Salas e Procedimentos porque o procedimento escolhe os profissionais habilitados.",
    },
    {
      permissions: ["professionals.view", "professionals.manage", "users.manage", "settings.manage-team"],
      description:
        "Cadastre a equipe que atende na clínica. Ao cadastrar, você escolhe o papel de cada pessoa. O que cada papel pode fazer se ajusta em Configurações > Permissões. Vem antes de Salas e Procedimentos porque o procedimento escolhe os profissionais habilitados.",
    },
  ])("no passo Profissionais só fala de cadastrar, escolher o papel e ajustar Permissões a quem pode $permissions", ({ permissions, description }) => {
    const professionals = tourSteps(permissions).find((step) => step.target === "/professionals");

    expect(professionals?.description).toBe(description);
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

  it.each([
    { target: "/appointments", role: "quem só vê a própria agenda, mesmo podendo criar", permissions: ["appointments.view-own", "appointments.create"] },
    { target: "/appointments", role: "quem vê a agenda da clínica sem poder criar", permissions: ["appointments.view-all"] },
    { target: "/patients", role: "quem vê pacientes sem poder cadastrar", permissions: ["patients.view"] },
  ])("não liga o passo $target ao progresso da configuração para $role", ({ target, permissions }) => {
    const step = tourSteps(permissions).find((candidate) => candidate.target === target);

    expect(step).toBeDefined();
    expect(step?.setupKey).toBeUndefined();
  });

  it("liga os passos Pacientes e Agenda ao progresso da configuração para quem cadastra paciente e agenda pela clínica", () => {
    const steps = tourSteps([...ALL_AREAS, "patients.create", "appointments.create"]);

    expect(steps.find((step) => step.target === "/patients")?.setupKey).toBe("patients");
    expect(steps.find((step) => step.target === "/appointments")?.setupKey).toBe("appointments");
  });

  it("termina no passo Ajuda dizendo onde refazer o tour", () => {
    const steps = tourSteps([]);

    expect(steps.at(-1)).toMatchObject({
      target: "help",
      title: "Ajuda",
      description: "Você pode refazer este tour quando quiser em Configurações > Ajuda.",
    });
  });
});
