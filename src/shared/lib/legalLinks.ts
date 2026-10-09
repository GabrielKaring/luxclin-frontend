const DEFAULT_LANDING_URL = "https://luxclin.app.br";

const LANDING_URL = (process.env.NEXT_PUBLIC_LANDING_URL || DEFAULT_LANDING_URL).replace(/\/+$/, "");

export const TERMS_URL = `${LANDING_URL}/termos/`;
export const PRIVACY_URL = `${LANDING_URL}/privacidade/`;
export const HELP_URL = "mailto:contato@luxclin.app.br";

export const EXTERNAL_LINK_PROPS = {
  target: "_blank",
  rel: "noopener noreferrer",
} as const;
