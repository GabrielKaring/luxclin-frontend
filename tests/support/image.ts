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

// O jsdom não decodifica imagem nem desenha em canvas. O dublê decide pelo modo, não pelo conteúdo do arquivo:
// "bitmap" decodifica por createImageBitmap, "img" faz createImageBitmap falhar e o <img> carregar,
// "unreadable" faz os dois falharem. O tamanho do JPEG é a área do canvas vezes a qualidade, em bytes;
// fora de image/jpeg o canvas sai sem compressão (4 bytes por pixel), como um PNG cru.
export function stubImageDecoding(decoder: Decoder, photo: Photo = { width: 4000, height: 3000 }) {
  const bitmapOptions: unknown[] = [];
  const encoded: EncodedCanvas[] = [];

  (globalThis as { createImageBitmap?: unknown }).createImageBitmap = jest.fn(async (_file: Blob, options?: unknown) => {
    bitmapOptions.push(options);
    if (decoder !== "bitmap") throw new Error("formato não suportado");
    return { ...photo, close: jest.fn() };
  });

  class FakeImage {
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    naturalWidth = photo.width;
    naturalHeight = photo.height;

    set src(_url: string) {
      setTimeout(() => (decoder === "img" ? this.onload?.() : this.onerror?.()), 0);
    }
  }
  globalThis.Image = FakeImage as unknown as typeof Image;

  URL.createObjectURL = jest.fn(() => "blob:foto");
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

// O drawImage real lança InvalidStateError quando a imagem decodificada já não está utilizável, por exemplo um
// bitmap fechado ou um canvas além do limite de memória do navegador; aqui ele lança sempre, depois de decodificar.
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
