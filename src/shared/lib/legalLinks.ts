const DEFAULT_LANDING_URL = "https://luxclin.app.br";

function stripTrailingSlashes(url: string): string {
  let result = url;
  while (result.endsWith("/")) result = result.slice(0, -1);
  return result;
}

const LANDING_URL = stripTrailingSlashes(process.env.NEXT_PUBLIC_LANDING_URL || DEFAULT_LANDING_URL);

export const TERMS_URL = `${LANDING_URL}/termos/`;
export const PRIVACY_URL = `${LANDING_URL}/privacidade/`;
export const HELP_URL = "mailto:contato@luxclin.app.br";

export const EXTERNAL_LINK_PROPS = {
  target: "_blank",
  rel: "noopener noreferrer",
} as const;
