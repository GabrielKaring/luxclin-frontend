import { can, canAny } from "@/shared/lib/can";

describe("can", () => {
  test("concede apenas a permissão presente na lista do usuário", () => {
    const permissions = ["patients.view", "appointments.create"];

    expect(can(permissions, "patients.view")).toBe(true);
    expect(can(permissions, "patients.edit")).toBe(false);
  });

  test("nega qualquer permissão quando a lista não veio", () => {
    expect(can(undefined, "patients.view")).toBe(false);
  });
});

describe("canAny", () => {
  test("concede quando ao menos uma das permissões está na lista e nega quando nenhuma está", () => {
    const permissions = ["medical-records.view"];

    expect(canAny(permissions, ["patients.view", "medical-records.view"])).toBe(true);
    expect(canAny(permissions, ["patients.view", "patients.edit"])).toBe(false);
  });
});
