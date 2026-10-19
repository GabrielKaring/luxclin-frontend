import { act, renderHook } from "@testing-library/react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { mockFetch } from "../../../../tests/support/fetch";
import { createTestQueryClient, queryWrapper } from "../../../../tests/support/render";
import type { ProcedureSchema } from "../schemas";
import { showProcedureFieldErrors, useCreateProcedure } from "./useProcedures";

jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const procedure = { name: "Limpeza de pele" } as ProcedureSchema;

describe("useCreateProcedure", () => {
  it("leva o erro de categoria para o campo sem aviso e avisa o erro de campo que o formulário não exibe", async () => {
    mockFetch([
      {
        method: "POST",
        path: "/api/v1/procedures",
        status: 422,
        body: { message: "Dados inválidos.", details: { category: ["Categoria inválida"] } },
      },
    ]);
    const { result } = renderHook(
      () => ({ create: useCreateProcedure(), form: useForm<ProcedureSchema>() }),
      { wrapper: queryWrapper(createTestQueryClient()) },
    );

    let error: unknown;
    await act(() => result.current.create.mutateAsync(procedure).catch((e: unknown) => { error = e; }));
    act(() => showProcedureFieldErrors(error, result.current.form.setError));

    expect(result.current.form.getFieldState("category").error?.message).toBe("Categoria inválida");
    expect(toast.error).not.toHaveBeenCalled();

    mockFetch([
      {
        method: "POST",
        path: "/api/v1/procedures",
        status: 422,
        body: { details: { category: ["Categoria inválida"], price: ["Preço inválido"] } },
      },
    ]);

    await act(() => result.current.create.mutateAsync(procedure).catch(() => undefined));

    expect(toast.error).toHaveBeenCalledWith("Preço inválido");
  });
});
