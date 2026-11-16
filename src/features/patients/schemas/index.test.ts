/** @jest-environment <rootDir>/tests/support/saoPauloEnvironment.ts */
import { clientSchema, type ClientSchema } from "./index";

const NOW = new Date("2026-03-15T12:00:00Z");

function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function yearsBefore(years: number, from = NOW) {
  const date = new Date(from);
  date.setUTCFullYear(date.getUTCFullYear() - years);
  return isoDate(date);
}

function daysAfter(days: number) {
  return isoDate(new Date(NOW.getTime() + days * 24 * 60 * 60 * 1000));
}

const ADULT: ClientSchema = {
  full_name: "Ana Lima Souza",
  cpf: "529.982.247-25",
  birth_date: yearsBefore(30),
  phone: "(11) 98765-4321",
  email: "",
  gender: "female",
  notes: "",
  guardian_name: "",
  guardian_cpf: "",
  is_vip: false,
};

const MINOR = { ...ADULT, birth_date: yearsBefore(10) };

function issuesOn(data: ClientSchema, field: keyof ClientSchema) {
  const result = clientSchema.safeParse(data);
  return result.success ? [] : result.error.issues.filter((issue) => issue.path[0] === field);
}

beforeEach(() => {
  jest.useFakeTimers().setSystemTime(NOW);
});

afterEach(() => {
  jest.useRealTimers();
});

describe("clientSchema", () => {
  it("reprova o CPF com dígito verificador inválido", () => {
    expect(issuesOn({ ...ADULT, cpf: "529.982.247-26" }, "cpf")).toEqual([
      expect.objectContaining({ message: "CPF inválido (dígito verificador)" }),
    ]);
  });

  it("reprova o nome acima de 255 caracteres com a mensagem em português", () => {
    expect(issuesOn({ ...ADULT, full_name: "A".repeat(256) }, "full_name")).toEqual([
      expect.objectContaining({ message: "Nome deve ter no máximo 255 caracteres" }),
    ]);
  });

  it("reprova as notas acima de 1000 caracteres com a mensagem em português", () => {
    expect(issuesOn({ ...ADULT, notes: "A".repeat(1001) }, "notes")).toEqual([
      expect.objectContaining({ message: "Notas devem ter no máximo 1000 caracteres" }),
    ]);
  });

  it.each([
    { quando: "hoje", birth_date: isoDate(NOW) },
    { quando: "amanhã", birth_date: daysAfter(1) },
  ])("reprova a data de nascimento de $quando", ({ birth_date }) => {
    expect(issuesOn({ ...ADULT, birth_date }, "birth_date")).toEqual([
      expect.objectContaining({ message: "Data deve estar no passado" }),
    ]);
  });

  it("exige o responsável do menor de 18 anos nos campos do responsável", () => {
    expect(issuesOn(MINOR, "guardian_name")).toEqual([
      expect.objectContaining({ message: "Obrigatório para menores de 18 anos" }),
    ]);
    expect(issuesOn(MINOR, "guardian_cpf")).toEqual([
      expect.objectContaining({ message: "Obrigatório para menores de 18 anos" }),
    ]);
  });

  it.each([
    { regra: "o CPF do responsável inválido", guardian: { guardian_cpf: "111.444.777-36" }, campo: "guardian_cpf" as const },
    { regra: "o nome do responsável acima de 255 caracteres", guardian: { guardian_name: "M".repeat(256) }, campo: "guardian_name" as const },
  ])("reprova no menor de 18 anos $regra", ({ guardian, campo }) => {
    const data = { ...MINOR, guardian_name: "Marta Lima", guardian_cpf: "111.444.777-35", ...guardian };

    expect(issuesOn(data, campo)).toHaveLength(1);
  });

  it("aceita o adulto com o responsável que sobrou digitado inválido", () => {
    expect(
      clientSchema.safeParse({ ...ADULT, guardian_name: "M".repeat(256), guardian_cpf: "111.444.777-36" }).success,
    ).toBe(true);
  });

  it("aceita o menor de 18 anos com responsável de CPF válido", () => {
    expect(
      clientSchema.safeParse({ ...MINOR, guardian_name: "Marta Lima", guardian_cpf: "111.444.777-35" }).success,
    ).toBe(true);
  });

  it("não exige responsável de quem completa 18 anos hoje, e exige de quem completa amanhã", () => {
    expect(clientSchema.safeParse({ ...ADULT, birth_date: yearsBefore(18) }).success).toBe(true);
    expect(issuesOn({ ...ADULT, birth_date: yearsBefore(18, new Date(daysAfter(1))) }, "guardian_name")).toHaveLength(1);
  });

  describe("às 22h de 15/03 em Brasília, quando em UTC já é dia 16", () => {
    beforeEach(() => {
      jest.setSystemTime(new Date("2026-03-16T01:00:00Z"));
    });

    it("reprova o nascimento em 15/03, que ainda é hoje no horário local", () => {
      expect(issuesOn({ ...ADULT, birth_date: "2026-03-15" }, "birth_date")).toEqual([
        expect.objectContaining({ message: "Data deve estar no passado" }),
      ]);
    });

    it("exige responsável de quem só completa 18 anos em 16/03", () => {
      expect(issuesOn({ ...ADULT, birth_date: "2008-03-16" }, "guardian_name")).toHaveLength(1);
    });
  });
});
