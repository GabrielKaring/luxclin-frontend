import { refreshSession } from "@/shared/api";
import { TOO_MANY_REQUESTS } from "@/shared/lib/http-status";
import { retryAfterHeaderOrDefault, waitMessage } from "@/shared/lib/throttle";
import type { PhotoType } from "@/shared/types/medicalRecord";
import { compressImage } from "./compressImage";

interface UploadArgs {
  appointmentId: string;
  recordId: string;
  files: File[];
  type: PhotoType;
  onProgress?: (percent: number) => void;
}

/**
 * Comprime e envia as fotos via multipart através do proxy BFF.
 * Usa XMLHttpRequest para reportar o progresso real de upload.
 * O token é injetado pelo proxy; nunca acessamos o storage diretamente.
 *
 * Em 401 (token expirado), renova a sessão e reenvia uma vez — reaproveitando
 * o mesmo refresh transparente do `api()`.
 */
export async function uploadPhotos({
  appointmentId,
  recordId,
  files,
  type,
  onProgress,
}: UploadArgs): Promise<void> {
  const compressed = await Promise.all(files.map(compressImage));

  const form = new FormData();
  form.append("type", type);
  compressed.forEach((file) => form.append("photos[]", file));

  const url = `/api/proxy/api/v1/appointments/${appointmentId}/records/${recordId}/photos`;

  await send(url, form, onProgress);
}

function send(url: string, form: FormData, onProgress?: (percent: number) => void, retry = true): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.withCredentials = true;
    // Lotes de até 10 fotos de ~1MB: 2 minutos cobrem conexões lentas.
    xhr.timeout = 120_000;

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress?.(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
        return;
      }

      // Token expirado: renova a sessão e reenvia uma única vez.
      if (xhr.status === 401 && retry) {
        refreshSession()
          .then(() => send(url, form, onProgress, false))
          .then(resolve, reject);
        return;
      }

      if (xhr.status === TOO_MANY_REQUESTS) {
        reject(new Error(waitMessage(retryAfterHeaderOrDefault(xhr.getResponseHeader("Retry-After")))));
        return;
      }

      reject(new Error(parseError(xhr.responseText)));
    };

    xhr.onerror = () => reject(new Error("Erro de rede ao enviar as fotos."));
    xhr.ontimeout = () => reject(new Error("Tempo esgotado ao enviar as fotos. Tente novamente."));
    xhr.send(form);
  });
}

function parseError(body: string): string {
  try {
    return (JSON.parse(body).message as string) ?? "Erro ao enviar as fotos.";
  } catch {
    return "Erro ao enviar as fotos.";
  }
}
