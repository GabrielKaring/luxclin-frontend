import { saveFailureMessage, toRoleErrors } from "./roleErrors";

describe("toRoleErrors", () => {
  test("permissions.N vai para a célula da N-ésima permissão enviada, e o resto vira só o primeiro erro do perfil", () => {
    expect(
      toRoleErrors(
        {
          "permissions.1": "Permissão desconhecida.",
          "permissions.9": "Fora da lista.",
          name: "Nome inválido.",
        },
        ["appointments.view", "financial.view"],
      ),
    ).toEqual({ role: "Fora da lista.", cells: { "financial.view": "Permissão desconhecida." } });
  });
});

describe("saveFailureMessage", () => {
  test("FORBIDDEN tem mensagem própria e o resto cita o perfil", () => {
    expect(saveFailureMessage({ code: "FORBIDDEN" }, "Recepção")).toBe(
      "Seu perfil não pode alterar as permissões da equipe.",
    );
    expect(saveFailureMessage({ code: "VALIDATION_ERROR" }, "Recepção")).toBe(
      "Não foi possível salvar as permissões de Recepção.",
    );
  });
});
