type Decoder = "bitmap" | "img" | "unreadable";

interface Photo {
  width: number;
  height: number;
}

export interface EncodedCanvas {
  width: number;
  height: number;
}

const ORIGINAL = {
  createImageBitmap: (globalThis as { createImageBitmap?: unknown }).createImageBitmap,
  Image: globalThis.Image,
  createObjectURL: URL.createObjectURL,
  revokeObjectURL: URL.revokeObjectURL,
  getContext: HTMLCanvasElement.prototype.getContext,
  toBlob: HTMLCanvasElement.prototype.toBlob,
};

export function bigFile(name: string, bytes: number, type = "image/jpeg"): File {
  return new File([new Uint8Array(bytes)], name, { type });
}

export function stubImageDecoding(
  decoder: Decoder,
  photo: Photo = { width: 4000, height: 3000 },
  { unreadableNames = [] as string[] } = {},
) {
  const bitmapOptions: unknown[] = [];
  const encoded: EncodedCanvas[] = [];
  const objectUrls = new Map<string, unknown>();
  const isUnreadable = (blob: unknown) => blob instanceof File && unreadableNames.includes(blob.name);

  (globalThis as { createImageBitmap?: unknown }).createImageBitmap = jest.fn(async (file: Blob, options?: unknown) => {
    bitmapOptions.push(options);
    if (decoder !== "bitmap" || isUnreadable(file)) throw new Error("formato não suportado");
    return { ...photo, close: jest.fn() };
  });

  class FakeImage {
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    naturalWidth = photo.width;
    naturalHeight = photo.height;

    set src(url: string) {
      const loads = decoder === "img" && !isUnreadable(objectUrls.get(url));
      setTimeout(() => (loads ? this.onload?.() : this.onerror?.()), 0);
    }
  }
  globalThis.Image = FakeImage as unknown as typeof Image;

  URL.createObjectURL = jest.fn((blob: Blob | MediaSource) => {
    const url = `blob:foto-${objectUrls.size + 1}`;
    objectUrls.set(url, blob);
    return url;
  });
  URL.revokeObjectURL = jest.fn();

  HTMLCanvasElement.prototype.getContext = jest.fn(() => ({
    fillStyle: "",
    fillRect: jest.fn(),
    drawImage: jest.fn(),
  })) as unknown as typeof HTMLCanvasElement.prototype.getContext;

  HTMLCanvasElement.prototype.toBlob = function (this: HTMLCanvasElement, callback, type, quality) {
    encoded.push({ width: this.width, height: this.height });
    const area = this.width * this.height;
    const bytes = type === "image/jpeg" ? Math.round(area * (quality ?? 0.92)) : area * 4;
    callback(new Blob([new Uint8Array(bytes)], { type: type ?? "image/png" }));
  };

  return { bitmapOptions, encoded };
}

export function failDrawing() {
  HTMLCanvasElement.prototype.getContext = jest.fn(() => ({
    fillStyle: "",
    fillRect: jest.fn(),
    drawImage: jest.fn(() => {
      throw new DOMException("The image source is detached.", "InvalidStateError");
    }),
  })) as unknown as typeof HTMLCanvasElement.prototype.getContext;
}

export function restoreImageDecoding() {
  (globalThis as { createImageBitmap?: unknown }).createImageBitmap = ORIGINAL.createImageBitmap;
  globalThis.Image = ORIGINAL.Image;
  URL.createObjectURL = ORIGINAL.createObjectURL;
  URL.revokeObjectURL = ORIGINAL.revokeObjectURL;
  HTMLCanvasElement.prototype.getContext = ORIGINAL.getContext;
  HTMLCanvasElement.prototype.toBlob = ORIGINAL.toBlob;
}
