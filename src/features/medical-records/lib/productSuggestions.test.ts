import type { TimelineEntry } from "@/shared/types/medicalRecord";
import { mergeProductSuggestions, productSuggestions } from "./productSuggestions";

function entry(date: string, applied_products: string[]): TimelineEntry {
  return {
    id: date,
    appointment_id: date,
    date,
    procedure_name: null,
    professional_name: null,
    notes_summary: null,
    notes: "",
    skin_observations: [],
    applied_products,
    status: "finalized",
  };
}

describe("productSuggestions", () => {
  test("sugere os produtos mais recentes primeiro, sem repetir por caixa ou espaço, até o limite", () => {
    const entries = [
      entry("2026-09-01", ["Ácido hialurônico", "Toxina"]),
      entry("2026-10-01", [" ácido HIALURÔNICO ", "Vitamina C", "  "]),
    ];

    expect(productSuggestions(entries)).toEqual(["ácido HIALURÔNICO", "Vitamina C", "Toxina"]);
    expect(productSuggestions(entries, 2)).toEqual(["ácido HIALURÔNICO", "Vitamina C"]);
  });
});

describe("mergeProductSuggestions", () => {
  test("mantém os da paciente e acrescenta os da clínica sem repetir, contando o limite só nos acrescentados", () => {
    expect(mergeProductSuggestions(["Toxina", "Peeling"], ["toxina", "Vitamina C", "Retinol", "Ureia"], 2)).toEqual([
      "Toxina",
      "Peeling",
      "Vitamina C",
      "Retinol",
    ]);
  });
});
