import { render, screen } from "@testing-library/react";
import { Tabs, TabsList, TabsTrigger } from "./tabs";
import { LuxSegmentedControl } from "./lux-segmented-control";

describe("trilho dos controles em pílula", () => {
  it("as abas em pílula e o segmentado assentam no fundo rebaixado, com o item ativo em superfície e sombra de card", () => {
    render(
      <>
        <Tabs defaultValue="a" variant="pill">
          <TabsList aria-label="Abas">
            <TabsTrigger value="a">A</TabsTrigger>
          </TabsList>
        </Tabs>
        <LuxSegmentedControl
          label="Período"
          value="dia"
          options={[{ value: "dia", label: "Dia" }]}
          onValueChange={() => {}}
        />
      </>,
    );

    for (const trilho of [screen.getByRole("tablist"), screen.getByRole("group", { name: "Período" })]) {
      expect(trilho).toHaveClass("bg-surface-sunken");
      expect(trilho).not.toHaveClass("bg-neutral-100");
    }
    for (const ativo of [screen.getByRole("tab", { name: "A" }), screen.getByRole("button", { name: "Dia" })]) {
      expect(ativo).toHaveClass("data-[state=active]:bg-surface", "data-[state=active]:shadow-card");
    }
  });
});
