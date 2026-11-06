import { reminderLabel } from "./reminder";

describe("reminderLabel", () => {
  it("dá a cada motivo de não envio o rótulo do contrato", () => {
    const reasons = ["quota_exhausted", "missing_email", "undeliverable_address", "delivery_failed"] as const;

    expect(reasons.map((reason) => reminderLabel({ status: "not_sent", reason }))).toEqual([
      "Não enviado: Cota de e-mails esgotada",
      "Não enviado: Paciente sem e-mail",
      "Não enviado: E-mail da paciente não recebe mensagens",
      "Não enviado: Falha no envio",
    ]);
  });
});
