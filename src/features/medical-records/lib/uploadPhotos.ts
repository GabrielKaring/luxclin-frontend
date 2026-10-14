import { refreshSession } from "@/shared/api";
import { TOO_MANY_REQUESTS } from "@/shared/lib/http-status";
import { retryAfterHeaderOrDefault, waitMessage } from "@/shared/lib/throttle";
import type { PhotoType } from "@/shared/types/medicalRecord";
import { compressImage } from "./compressImage";
import { UnreadableImageError } from "./errors";

interface UploadArgs {
  appointmentId: string;
  recordId: string;
  files: File[];
  type: PhotoType;
  onProgress?: (percent: number) => void;
}

export async function uploadPhotos({
  appointmentId,
  recordId,
  files,
  type,
  onProgress,
}: UploadArgs): Promise<void> {
  const form = new FormData();
  form.append("type", type);
  for (const file of files) {
    form.append("photos[]", await prepare(file));
  }

  const url = `/api/proxy/api/v1/appointments/${appointmentId}/records/${recordId}/photos`;

  await send(url, form, onProgress);
}

async function prepare(file: File): Promise<File> {
  try {
    return await compressImage(file);
  } catch (error) {
    if (error instanceof UnreadableImageError) throw error;
    throw new Error("Não foi possível preparar a foto. Tente de novo.");
  }
}

function send(url: string, form: FormData, onProgress?: (percent: number) => void, retry = true): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.withCredentials = true;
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
