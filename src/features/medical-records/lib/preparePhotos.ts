import { preparePhoto } from "./compressImage";
import { UnreadableImageError } from "./errors";

const UNREADABLE_PHOTO_MESSAGE = "Não foi possível ler esta foto. Envie em JPEG ou PNG.";
const PREPARATION_FAILED_MESSAGE = "Não foi possível preparar a foto. Tente de novo.";

export interface RejectedPhoto {
  name: string;
  message: string;
}

interface PreparedBatch {
  prepared: File[];
  rejected: RejectedPhoto[];
}

export async function preparePhotos(files: readonly File[]): Promise<PreparedBatch> {
  const prepared: File[] = [];
  const rejected: RejectedPhoto[] = [];

  for (const file of files) {
    try {
      prepared.push(await preparePhoto(file));
    } catch (error) {
      const message = error instanceof UnreadableImageError ? UNREADABLE_PHOTO_MESSAGE : PREPARATION_FAILED_MESSAGE;
      rejected.push({ name: file.name, message });
    }
  }

  return { prepared, rejected };
}
