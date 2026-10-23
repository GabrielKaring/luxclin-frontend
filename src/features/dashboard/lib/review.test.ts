import { reviewMessage } from "./review";

describe("reviewMessage", () => {
  test("pede para combinar o novo horário com o paciente, concordando com a quantidade", () => {
    const one = reviewMessage(1, "2026-10-24T13:00:00Z");
    const many = reviewMessage(3, "2026-10-24T13:00:00Z");

    expect(one).toMatch(/^Ele é em .+\. Combine um novo horário com o paciente\.$/);
    expect(many).toMatch(/^O primeiro é em .+\. Combine um novo horário com os pacientes\.$/);
  });
});
