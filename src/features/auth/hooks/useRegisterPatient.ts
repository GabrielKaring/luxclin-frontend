"use client";

import { useMutation } from "@tanstack/react-query";
import { api, parseFieldErrors, type ApiErrorBody } from "@/shared/api";
import { onlyDigits } from "@/shared/lib/cpf";
import { TOO_MANY_REQUESTS, UNPROCESSABLE_ENTITY } from "@/shared/lib/http-status";
import { retryAfterOrDefault } from "@/shared/lib/throttle";
import type { RegisterPatientSchema } from "../schemas";

export const CLINIC_FIELD = "clinic_id";

export type RegisterPatientFailureCode =
  | "VALIDATION_ERROR"
  | "TOO_MANY_REQUESTS"
  | "CONNECTION_ERROR"
  | "UNKNOWN";

export class RegisterPatientError extends Error {
  readonly code: RegisterPatientFailureCode;
  readonly fields: Record<string, string>;
  readonly retryAfter?: number;

  constructor(
    code: RegisterPatientFailureCode,
    { fields = {}, retryAfter }: { fields?: Record<string, string>; retryAfter?: number } = {}
  ) {
    super(code);
    this.name = "RegisterPatientError";
    this.code = code;
    this.fields = fields;
    this.retryAfter = retryAfter;
  }
}

export interface RegisterPatientInput extends RegisterPatientSchema {
  clinicId: string;
}

async function failureFrom(response: Response): Promise<RegisterPatientError> {
  if (response.status === TOO_MANY_REQUESTS) {
    return new RegisterPatientError("TOO_MANY_REQUESTS", {
      retryAfter: retryAfterOrDefault(response),
    });
  }

  if (response.status === UNPROCESSABLE_ENTITY) {
    const body = (await response.json().catch(() => null)) as ApiErrorBody | null;

    if (body?.code === "VALIDATION_ERROR") {
      return new RegisterPatientError("VALIDATION_ERROR", { fields: parseFieldErrors(body) });
    }
  }

  return new RegisterPatientError("UNKNOWN");
}

export function useRegisterPatient() {
  return useMutation<void, RegisterPatientError, RegisterPatientInput>({
    mutationFn: async ({ name, email, cpf, phone, clinicId }) => {
      let response: Response;

      try {
        response = await api(
          "/api/proxy/api/v1/portal/register",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: name.trim(),
              email: email.trim(),
              cpf: onlyDigits(cpf),
              ...(phone.trim() ? { phone: phone.trim() } : {}),
              [CLINIC_FIELD]: clinicId,
            }),
          },
          false
        );
      } catch {
        throw new RegisterPatientError("CONNECTION_ERROR");
      }

      if (!response.ok) {
        throw await failureFrom(response);
      }
    },
  });
}
