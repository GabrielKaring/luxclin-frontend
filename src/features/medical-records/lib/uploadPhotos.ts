import {
  displayableErrorBody,
  NetworkError,
  parseFieldErrors,
  refreshSession,
  type ApiErrorBody,
} from "@/shared/api";
import { bodyCode, errorMeta, HttpLoadError } from "@/shared/lib/http-error";
import { TOO_MANY_REQUESTS, UNPROCESSABLE_ENTITY } from "@/shared/lib/http-status";
import { retryAfterHeaderOrDefault, waitMessage } from "@/shared/lib/throttle";
import type { PhotoType } from "@/shared/types/medicalRecord";
import { PhotoUploadError } from "./errors";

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
    form.append("photos[]", file);
  }

  const url = `/api/proxy/api/v1/appointments/${appointmentId}/records/${recordId}/photos`;

  await send(url, form, onProgress);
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

      reject(failureFrom(xhr.status, xhr.responseText));
    };

    xhr.onerror = () => reject(new NetworkError());
    xhr.ontimeout = () => reject(new Error("Tempo esgotado ao enviar as fotos. Tente novamente."));
    xhr.send(form);
  });
}

const UPLOAD_FALLBACK = "Erro ao enviar as fotos.";
const PHOTO_FIELD = /^photos\.(\d+)$/;

function failureFrom(status: number, responseText: string): Error {
  const body = displayableErrorBody(status, parseBody(responseText) ?? {});
  const message = typeof body.message === "string" && body.message.trim() ? body.message : UPLOAD_FALLBACK;

  if (status !== UNPROCESSABLE_ENTITY || body.code !== "VALIDATION_ERROR") {
    return new HttpLoadError(status, message, undefined, bodyCode(body), errorMeta(body));
  }

  const photoErrors = new Map<number, string>();
  for (const [field, fieldMessage] of Object.entries(parseFieldErrors(body))) {
    const match = PHOTO_FIELD.exec(field);
    if (match) photoErrors.set(Number(match[1]), fieldMessage);
  }

  return new PhotoUploadError(message, photoErrors);
}

function parseBody(responseText: string): ApiErrorBody | null {
  try {
    const body: unknown = JSON.parse(responseText);
    return body !== null && typeof body === "object" ? (body as ApiErrorBody) : null;
  } catch {
    return null;
  }
}
