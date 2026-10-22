import { render } from "@testing-library/react";
import { LuxClientSearch } from ".";

describe("LuxClientSearch", () => {
  it("mostra a lupa em neutral-500", () => {
    const { container } = render(
      <LuxClientSearch
        search=""
        onSearchChange={() => {}}
        term=""
        results={undefined}
        isSearching={false}
        isError={false}
        onSelect={() => {}}
      />,
    );

    expect(container.querySelector("svg.lucide-search")).toHaveClass("text-neutral-500");
  });
});
