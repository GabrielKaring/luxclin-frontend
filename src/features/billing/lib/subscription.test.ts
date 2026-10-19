import { PayloadError } from "@/shared/lib/http-error";
import { subscriptionFromBody } from "./subscription";

describe("subscriptionFromBody", () => {
  it("lê data null como clínica sem assinatura e o corpo sem data como erro de leitura", () => {
    expect(subscriptionFromBody({ data: null })).toBeNull();
    expect(() => subscriptionFromBody({})).toThrow(PayloadError);
    expect(() => subscriptionFromBody(null)).toThrow(PayloadError);
  });

  it("lê o estorno do pagamento só como reembolso ou contestação e trata outro valor como pagamento sem estorno", () => {
    const payment = (reversal: unknown) => ({ paid_at: null, amount_cents: 14700, method: "card", receipt_url: null, reversal });
    const subscription = subscriptionFromBody({
      data: {
        plan: "profissional",
        interval: "monthly",
        status: "active",
        current_period_end: null,
        cancel_at_period_end: false,
        scheduled_change: null,
        payments: [payment("refund"), payment("chargeback"), payment("dispute"), payment(undefined)],
        pending_checkout: null,
      },
    });

    expect(subscription?.payments.map((entry) => entry.reversal)).toEqual(["refund", "chargeback", null, null]);
  });
});
