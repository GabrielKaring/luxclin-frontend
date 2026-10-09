"use client";

import { useMutation } from "@tanstack/react-query";
import { api, parseFieldErrors, type ApiErrorBody } from "@/shared/api";
import { TOO_MANY_REQUESTS } from "@/shared/lib/http-status";
import { retryAfterOrDefault } from "@/shared/lib/throttle";
import type { RegisterClinicSchema } from "../schemas";

const UNPROCESSABLE_ENTITY = 422;

export type RegisterClinicFailureCode =
  | "VALIDATION_ERROR"
  | "TOO_MANY_REQUESTS"
  | "CONNECTION_ERROR"
  | "UNKNOWN";

export class RegisterClinicError extends Error {
  readonly code: RegisterClinicFailureCode;
  readonly fields: Record<string, string>;
  readonly retryAfter?: number;

  constructor(
    code: RegisterClinicFailureCode,
    { fields = {}, retryAfter }: { fields?: Record<string, string>; retryAfter?: number } = {}
  ) {
    super(code);
    this.name = "RegisterClinicError";
    this.code = code;
    this.fields = fields;
    this.retryAfter = retryAfter;
  }
}

async function failureFrom(response: Response): Promise<RegisterClinicError> {
  if (response.status === TOO_MANY_REQUESTS) {
    return new RegisterClinicError("TOO_MANY_REQUESTS", {
      retryAfter: retryAfterOrDefault(response),
    });
  }

  if (response.status === UNPROCESSABLE_ENTITY) {
    const body = (await response.json().catch(() => null)) as ApiErrorBody | null;

    if (body?.code === "VALIDATION_ERROR") {
      return new RegisterClinicError("VALIDATION_ERROR", { fields: parseFieldErrors(body) });
    }
  }

  return new RegisterClinicError("UNKNOWN");
}

export function useRegisterClinic() {
  return useMutation<void, RegisterClinicError, RegisterClinicSchema>({
    mutationFn: async ({ clinicName, ownerName, email, termsAccepted }) => {
      let response: Response;

      try {
        response = await api(
          "/api/proxy/api/v1/auth/register-clinic",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              clinic_name: clinicName,
              owner_name: ownerName,
              email,
              terms_accepted: termsAccepted,
            }),
          },
          false
        );
      } catch {
        throw new RegisterClinicError("CONNECTION_ERROR");
      }

      if (!response.ok) {
        throw await failureFrom(response);
      }
    },
  });
}
