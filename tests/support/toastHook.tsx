import { act, render, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { Toaster } from "sonner";
import { ClinicBillingProvider } from "@/shared/providers/clinic-billing-provider";
import type { ClinicBilling } from "@/shared/types/billing";
import { createTestQueryClient, queryWrapper } from "./render";

export const BILLING_OWNER: ClinicBilling = { canManage: true, contactName: "Marta Ribeiro" };

export const CANCELED_SUBSCRIPTION_BODY = {
  error: true,
  code: "SUBSCRIPTION_INACTIVE",
  message: "A assinatura da clínica não está ativa.",
  status: "canceled",
};

export const CANCELED_SUBSCRIPTION_TOAST = "A assinatura não está ativa e a clínica está em somente leitura.";

export const NETWORK_MESSAGE = "Não foi possível falar com o servidor. Verifique a conexão.";

export function rejectFetchAsOffline() {
  globalThis.fetch = jest.fn(() => Promise.reject(new TypeError("Failed to fetch"))) as typeof fetch;
}

export function toastsSettled() {
  return act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));
}

export function renderHookWithToasts<Result>(hook: () => Result, billing: ClinicBilling = BILLING_OWNER) {
  render(<Toaster />);
  const QueryWrapper = queryWrapper(createTestQueryClient());
  const wrapper = ({ children }: Readonly<{ children: ReactNode }>) => (
    <ClinicBillingProvider billing={billing}>
      <QueryWrapper>{children}</QueryWrapper>
    </ClinicBillingProvider>
  );

  return renderHook(hook, { wrapper });
}
