import { toPermissionMatrix } from "./permissionMatrix";

const ROLES = [{ name: "receptionist", editable: true, permissions: [] }];

describe("toPermissionMatrix", () => {
  test("módulo sem available e sem required_plan fica disponível e sem plano exigido", () => {
    const matrix = toPermissionMatrix({
      modules: [
        {
          key: "appointments",
          label: "Agenda",
          permissions: [{ key: "appointments.create", label: "Criar agendamentos" }],
        },
      ],
      roles: ROLES,
    });

    expect(matrix.modules).toEqual([
      expect.objectContaining({ key: "appointments", available: true, requiredPlan: null }),
    ]);
  });

  test("o módulo billing não entra na matriz", () => {
    const matrix = toPermissionMatrix({
      modules: [
        { key: "billing", label: "Assinatura", permissions: [{ key: "billing.manage", label: "Gerenciar assinatura" }] },
        { key: "dashboard", label: "Painel", permissions: [{ key: "dashboard.view", label: "Ver painel" }] },
      ],
      roles: ROLES,
    });

    expect(matrix.modules.map((module) => module.key)).toEqual(["dashboard"]);
  });
});
