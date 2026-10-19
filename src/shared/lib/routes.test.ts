import { isPrivateRoute, safeNext } from "./routes";

describe("isPrivateRoute", () => {
  test("trata a assinatura e as subrotas dela como área privada", () => {
    expect(isPrivateRoute("/billing")).toBe(true);
    expect(isPrivateRoute("/billing/plans")).toBe(true);
  });
});

describe("safeNext", () => {
  test("aceita só caminho privado ou o onboarding, e manda o resto para o dashboard", () => {
    expect(safeNext("/patients?q=ana")).toBe("/patients?q=ana");
    expect(safeNext("/onboarding")).toBe("/onboarding");
    expect(safeNext("//evil.com/patients")).toBe("/dashboard");
    expect(safeNext("https://evil.com")).toBe("/dashboard");
    expect(safeNext("/login")).toBe("/dashboard");
    expect(safeNext(null)).toBe("/dashboard");
  });
});
