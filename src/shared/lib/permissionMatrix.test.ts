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
});
