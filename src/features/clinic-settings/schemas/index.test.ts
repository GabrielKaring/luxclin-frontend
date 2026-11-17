import { clinicProfileSchema, type ClinicProfileSchema } from "./index";

const PROFILE: ClinicProfileSchema = {
  name: "Clínica Bela",
  email: "",
  address: {},
};

const LONG_VALID_EMAIL = `${"a".repeat(249)}@bela.com`;

function emailIssues(email: string) {
  const result = clinicProfileSchema.safeParse({ ...PROFILE, email });
  return result.success ? [] : result.error.issues.filter((issue) => issue.path[0] === "email");
}

describe("clinicProfileSchema", () => {
  it("reprova o e-mail de formato válido acima de 255 caracteres pelo tamanho", () => {
    expect(emailIssues(LONG_VALID_EMAIL)).toEqual([
      expect.objectContaining({ message: "E-mail deve ter no máximo 255 caracteres" }),
    ]);
  });

  it("reprova o e-mail malformado como inválido", () => {
    expect(emailIssues("clinica.bela.com")).toEqual([expect.objectContaining({ message: "E-mail inválido" })]);
  });
});
