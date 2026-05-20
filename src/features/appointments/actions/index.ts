"use server";

import type { AppointmentSchema } from "../schemas";

interface ActionResult {
  success: boolean;
  message?: string;
}

export async function createAppointmentAction(
  data: AppointmentSchema
): Promise<ActionResult> {
  const response = await fetch(
    `${process.env.NEXT_PUBLIC_APP_URL}/api/proxy/api/v1/appointments`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }
  );

  if (!response.ok) {
    return { success: false, message: "Erro ao criar agendamento." };
  }

  return { success: true };
}
