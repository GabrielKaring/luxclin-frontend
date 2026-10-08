import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { ClinicTimezoneProvider } from "@/shared/providers/clinic-timezone-provider";
import { PermissionsProvider } from "@/shared/providers/permissions-provider";

export function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
}

export function queryWrapper(client: QueryClient) {
  return function QueryWrapper({ children }: Readonly<{ children: ReactNode }>) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

export function renderWithProviders(
  ui: ReactElement,
  { permissions = [] as string[], timezone = "America/Sao_Paulo" } = {},
) {
  const client = createTestQueryClient();
  return {
    client,
    ...render(
      <QueryClientProvider client={client}>
        <ClinicTimezoneProvider timezone={timezone}>
          <PermissionsProvider permissions={permissions}>{ui}</PermissionsProvider>
        </ClinicTimezoneProvider>
      </QueryClientProvider>,
    ),
  };
}
