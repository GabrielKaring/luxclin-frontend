import type { Professional } from "@/shared/types/professional";
import { jobTitleSuggestions } from "./job-titles";

describe("jobTitleSuggestions", () => {
  test("junta os cargos da equipe aos comuns, sem repetir por caixa, com a grafia da equipe e em ordem alfabética", () => {
    const team = [{ job_title: " esteticista " }, { job_title: "Cosmetóloga" }, { job_title: null }] as Professional[];

    expect(jobTitleSuggestions(team)).toEqual([
      "Biomédica esteta",
      "Cosmetóloga",
      "Dermatologista",
      "esteticista",
      "Fisioterapeuta dermato",
    ]);
  });
});
