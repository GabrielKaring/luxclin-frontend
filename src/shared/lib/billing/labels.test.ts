import { MODULE_LABELS } from "./labels";

describe("MODULE_LABELS", () => {
  test("nenhum recurso do plano fala em cliente", () => {
    for (const label of Object.values(MODULE_LABELS)) {
      expect(label).not.toMatch(/cliente/i);
    }
  });
});
