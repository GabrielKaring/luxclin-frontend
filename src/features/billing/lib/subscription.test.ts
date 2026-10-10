import { PayloadError } from "@/shared/lib/http-error";
import { subscriptionFromBody } from "./subscription";

describe("subscriptionFromBody", () => {
  it("lê data null como clínica sem assinatura e o corpo sem data como erro de leitura", () => {
    expect(subscriptionFromBody({ data: null })).toBeNull();
    expect(() => subscriptionFromBody({})).toThrow(PayloadError);
    expect(() => subscriptionFromBody(null)).toThrow(PayloadError);
  });
});
