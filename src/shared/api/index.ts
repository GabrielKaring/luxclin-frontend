// Barrel client-safe do módulo de API.
// `serverApi` NÃO é reexportado aqui: ele importa `next/headers` (server-only)
// e, se exposto neste barrel, é arrastado para dentro de client components,
// quebrando o build. Server Components devem importar de "@/shared/api/server".
export { api, NetworkError, refreshSession } from "./client";
export {
  displayableErrorBody,
  errorBody,
  parseApiError,
  type ApiErrorBody,
} from "./parseApiError";
export { parseFieldErrors } from "./parseFieldErrors";
export {
  FieldSaveError,
  fieldSaveError,
  showFieldSaveErrors,
  type FieldSaveErrorMessages,
} from "./fieldSaveError";
