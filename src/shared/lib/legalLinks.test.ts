type LegalLinks = typeof import("./legalLinks");

const ORIGINAL_LANDING_URL = process.env.NEXT_PUBLIC_LANDING_URL;

function loadWithLandingUrl(value: string | undefined): LegalLinks {
  if (value === undefined) delete process.env.NEXT_PUBLIC_LANDING_URL;
  else process.env.NEXT_PUBLIC_LANDING_URL = value;

  let links!: LegalLinks;
  jest.isolateModules(() => {
    links = jest.requireActual<LegalLinks>("./legalLinks");
  });
  return links;
}

afterEach(() => {
  if (ORIGINAL_LANDING_URL === undefined) delete process.env.NEXT_PUBLIC_LANDING_URL;
  else process.env.NEXT_PUBLIC_LANDING_URL = ORIGINAL_LANDING_URL;
});

describe("links legais", () => {
  it("aponta para a landing de produção quando NEXT_PUBLIC_LANDING_URL não está definida", () => {
    const links = loadWithLandingUrl(undefined);

    expect(links.TERMS_URL).toBe("https://luxclin.app.br/termos/");
    expect(links.PRIVACY_URL).toBe("https://luxclin.app.br/privacidade/");
  });

  it.each([
    "https://staging.luxclin.app.br",
    "https://staging.luxclin.app.br/",
    "https://staging.luxclin.app.br///",
  ])(
    "monta termos e privacidade sobre NEXT_PUBLIC_LANDING_URL=%s sem barra dupla",
    (landingUrl) => {
      const links = loadWithLandingUrl(landingUrl);

      expect(links.TERMS_URL).toBe("https://staging.luxclin.app.br/termos/");
      expect(links.PRIVACY_URL).toBe("https://staging.luxclin.app.br/privacidade/");
    },
  );
});
