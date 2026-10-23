import type { ReactNode } from "react";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FormProvider, useForm, useFormContext, useFormState } from "react-hook-form";
import type { ClinicSettingsSchema } from "../schemas";
import { BusinessHourRow } from "./BusinessHourRow";

const MONDAY_OPENING = "business_hours.0.opening_time" as const;

function OpeningTouchState() {
  const { getFieldState } = useFormContext<ClinicSettingsSchema>();
  const formState = useFormState<ClinicSettingsSchema>();
  return <p>{getFieldState(MONDAY_OPENING, formState).isTouched ? "abertura tocada" : "abertura intocada"}</p>;
}

function FormWithMonday({ children }: Readonly<{ children: ReactNode }>) {
  const form = useForm<ClinicSettingsSchema>({
    defaultValues: {
      timezone: "America/Sao_Paulo",
      business_hours: [{ weekday: 1, is_open: true, opening_time: "08:00", closing_time: "18:00" }],
    },
  });
  return <FormProvider {...form}>{children}</FormProvider>;
}

describe("BusinessHourRow", () => {
  it("marca o horário de abertura como tocado quando o foco sai do select", async () => {
    const user = userEvent.setup();
    render(
      <FormWithMonday>
        <BusinessHourRow index={0} label="Segunda-feira" disabled={false} />
        <OpeningTouchState />
      </FormWithMonday>,
    );

    const opening = screen.getByRole("combobox", { name: "Abertura de Segunda-feira" });
    act(() => opening.focus());
    expect(screen.getByText("abertura intocada")).toBeInTheDocument();

    await user.tab();

    expect(screen.getByText("abertura tocada")).toBeInTheDocument();
  });
});
