import "server-only";

export function apiUrl(): string {
  const configured = process.env.API_URL?.trim();
  if (configured) {
    return configured;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("API_URL não definida: o front não sobe em produção sem o endereço da API");
  }
  return "http://localhost:8000";
}
