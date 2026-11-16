import { createEquipmentSchema } from "./index";

describe("createEquipmentSchema", () => {
  it("reprova o nome acima de 255 caracteres com a mensagem em português", () => {
    const result = createEquipmentSchema.safeParse({ name: "A".repeat(256) });

    expect(result.success ? [] : result.error.issues.filter((issue) => issue.path[0] === "name")).toEqual([
      expect.objectContaining({ message: "Nome deve ter no máximo 255 caracteres" }),
    ]);
  });
});
