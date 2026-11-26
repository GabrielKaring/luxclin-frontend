import { act, renderHook, waitFor } from "@testing-library/react";
import { mockFetch } from "../../../tests/support/fetch";
import { createTestQueryClient, queryWrapper } from "../../../tests/support/render";
import { useClientSearch } from "./useClientSearch";

const META = { current_page: 1, last_page: 1, per_page: 10, total: 2 };

function clients(...names: [string, string][]) {
  return { data: names.map(([id, full_name]) => ({ id, full_name })), meta: META };
}

function renderClientSearch() {
  const calls = mockFetch([
    { path: "/api/proxy/api/v1/clients?per_page=10", body: clients(["c1", "Ana Souza"], ["c2", "Bia Lima"]) },
    { path: "/api/proxy/api/v1/clients?search=ana", body: clients(["c1", "Ana Souza"]) },
  ]);
  const hook = renderHook(() => useClientSearch(), { wrapper: queryWrapper(createTestQueryClient()) });
  return { calls, ...hook };
}

describe("useClientSearch", () => {
  it("sem termo consulta as 10 primeiras pacientes da clínica, sem search", async () => {
    const { calls, result } = renderClientSearch();

    await waitFor(() =>
      expect(result.current.query.data).toEqual([
        { id: "c1", name: "Ana Souza" },
        { id: "c2", name: "Bia Lima" },
      ]),
    );
    expect(calls.map((call) => call.url)).toEqual(["/api/proxy/api/v1/clients?per_page=10"]);
  });

  it("com termo filtra só por search, sem per_page, e apagar o termo volta para a lista inicial", async () => {
    const { calls, result } = renderClientSearch();

    act(() => result.current.setSearch("ana"));
    await waitFor(() => expect(result.current.query.data).toEqual([{ id: "c1", name: "Ana Souza" }]));
    expect(calls.map((call) => call.url)).toContain("/api/proxy/api/v1/clients?search=ana");

    act(() => result.current.setSearch(""));
    await waitFor(() => expect(result.current.term).toBe(""));
    await waitFor(() =>
      expect(result.current.query.data).toEqual([
        { id: "c1", name: "Ana Souza" },
        { id: "c2", name: "Bia Lima" },
      ]),
    );
  });
});
