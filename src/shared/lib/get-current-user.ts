import { cache } from "react";
import { serverApi } from "@/shared/api/server";

export interface CurrentUser {
  name: string;
  roles: string[];
  usesCommission: boolean;
  onboardingCompleted: boolean;
}

export type CurrentUserResult =
  | { status: "ok"; user: CurrentUser }
  | { status: "unidentified" }
  | { status: "forbidden" }
  | { status: "unavailable" };

export const getCurrentUserResult = cache(async (): Promise<CurrentUserResult> => {
  try {
    const res = await serverApi("api/v1/me");
    if (res.status === 401) return { status: "unidentified" };
    if (res.status === 403) return { status: "forbidden" };
    if (!res.ok) return { status: "unavailable" };

    const { data } = (await res.json()) as {
      data?: {
        name?: string;
        roles?: string[];
        clinic?: { uses_commission?: boolean; onboarding_completed?: boolean };
      };
    };

    return {
      status: "ok",
      user: {
        name: data?.name ?? "",
        roles: data?.roles ?? [],
        usesCommission: data?.clinic?.uses_commission !== false,
        onboardingCompleted: data?.clinic?.onboarding_completed !== false,
      },
    };
  } catch {
    return { status: "unavailable" };
  }
});

