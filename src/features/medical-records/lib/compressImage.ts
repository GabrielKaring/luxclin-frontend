import { UnreadableImageError } from "./errors";

const KEEP_AS_IS_BYTES = 1_000_000;
const MAX_BYTES = 4_000_000;
const MAX_DIMENSION = 2560;
const INITIAL_QUALITY = 0.85;
const MIN_QUALITY = 0.5;
const QUALITY_STEP = 0.1;

interface DecodedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  release: () => void;
}

export async function compressImage(file: File): Promise<File> {
  if (typeof document === "undefined" || !file.type.startsWith("image/")) {
    return file;
  }

  if (file.size <= KEEP_AS_IS_BYTES) {
    return file;
  }

  return (await reencodeAsJpeg(file)) ?? file;
}

export async function preparePhoto(file: File): Promise<File> {
  const prepared = await reencodeAsJpeg(file);
  if (!prepared) throw new Error(`O navegador não regravou a foto "${file.name}".`);
  return prepared;
}

async function reencodeAsJpeg(file: File): Promise<File | null> {
  const image = await decodeImage(file);
  const canvas = document.createElement("canvas");

  try {
    const scale = Math.min(MAX_DIMENSION / image.width, MAX_DIMENSION / image.height, 1);
    const width = Math.round(image.width * scale);
    const height = Math.round(image.height * scale);

    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(image.source, 0, 0, width, height);

    let quality = INITIAL_QUALITY;
    let blob = await toBlob(canvas, quality);

    while (blob && blob.size > MAX_BYTES && quality > MIN_QUALITY) {
      quality -= QUALITY_STEP;
      blob = await toBlob(canvas, quality);
    }

    if (!blob) return null;

    const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
    return new File([blob], name, { type: "image/jpeg" });
  } finally {
    image.release();
    canvas.width = 0;
    canvas.height = 0;
  }
}

async function decodeImage(file: File): Promise<DecodedImage> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    return {
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      release: () => bitmap.close(),
    };
  } catch {
    return decodeWithImageElement(file);
  }
}

function decodeWithImageElement(file: File): Promise<DecodedImage> {
  const url = URL.createObjectURL(file);
  const release = () => URL.revokeObjectURL(url);

  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () =>
      resolve({ source: image, width: image.naturalWidth, height: image.naturalHeight, release });
    image.onerror = () => {
      release();
      reject(new UnreadableImageError(file.name));
    };
    image.src = url;
  });
}

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/jpeg", quality);
  });
}
