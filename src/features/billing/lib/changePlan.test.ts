import { changePlanResult, changePlanSuccessMessage } from "./changePlan";

const CLINIC_TIMEZONE = "America/Sao_Paulo";
const NEAR_MIDNIGHT_CHANGE = "2026-11-10T02:00:00Z";

function successMessage(body: unknown) {
  const result = changePlanResult(body);
  if (result.kind === "checkout") throw new Error("resposta lida como checkout");
  return changePlanSuccessMessage(result, CLINIC_TIMEZONE);
}

describe("mensagem de sucesso da troca de plano sem pagamento", () => {
  it.each([
    {
      caso: "troca agendada sem módulos perdidos dá a data no fuso da clínica",
      data: { scheduled_change: { plan: "essencial", interval: "monthly", effective_at: NEAR_MIDNIGHT_CHANGE }, lost_modules: [] },
      message: "Troca de plano agendada para 09/11/2026.",
    },
    {
      caso: "um módulo perdido deixa de valer nessa data, no singular",
      data: { scheduled_change: { plan: "profissional", interval: "monthly", effective_at: NEAR_MIDNIGHT_CHANGE }, lost_modules: ["predictive_analytics"] },
      message: "Troca de plano agendada para 09/11/2026. Recomendações deixa de valer nessa data: exporte os dados antes.",
    },
    {
      caso: "sem data na resposta cai na próxima cobrança",
      data: { scheduled_change: { plan: "essencial", interval: "monthly", effective_at: null }, lost_modules: ["financial", "client_portal"] },
      message: "Troca de plano agendada para a próxima cobrança. Financeiro e comissões e Portal do Paciente deixam de valer com a troca: exporte os dados antes.",
    },
    {
      caso: "troca agendada nula diz que a troca foi desfeita",
      data: { scheduled_change: null, lost_modules: [] },
      message: "A troca de plano agendada foi desfeita.",
    },
  ])("$caso", ({ data, message }) => {
    expect(successMessage({ data })).toBe(message);
  });
});
