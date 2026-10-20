import { bigFile, restoreImageDecoding, stubImageDecoding } from "../../../../tests/support/image";
import { compressImage, preparePhoto } from "./compressImage";

const BACKEND_LIMIT_BYTES = 4_000_000;
const MAX_SIDE = 2560;

afterEach(() => restoreImageDecoding());

describe("compressImage", () => {
  it("devolve a foto de até 1 MB como veio, sem decodificar", async () => {
    stubImageDecoding("bitmap");
    const small = bigFile("pequena.png", 900_000, "image/png");

    expect(await compressImage(small)).toBe(small);
    expect(globalThis.createImageBitmap).not.toHaveBeenCalled();
  });

  it.each(["bitmap", "img"] as const)(
    "reduz a foto grande da câmera para JPEG com lado maior de até 2560px e dentro do limite do servidor (decodificada por %s)",
    async (decoder) => {
      const { encoded } = stubImageDecoding(decoder, { width: 4000, height: 3000 });

      const result = await compressImage(bigFile("IMG_0001.jpeg", 9_000_000));

      const last = encoded.at(-1)!;
      expect(Math.max(last.width, last.height)).toBe(MAX_SIDE);
      expect(last.width / last.height).toBeCloseTo(4 / 3, 2);
      expect(result.type).toBe("image/jpeg");
      expect(result.name).toBe("IMG_0001.jpg");
      expect(result.size).toBeLessThanOrEqual(BACKEND_LIMIT_BYTES);
    },
  );

  it("pede ao navegador a orientação da foto gravada no EXIF", async () => {
    const { bitmapOptions } = stubImageDecoding("bitmap");

    await compressImage(bigFile("deitada.jpg", 9_000_000));

    expect(bitmapOptions).toEqual([{ imageOrientation: "from-image" }]);
  });
});

describe("preparePhoto", () => {
  it("regrava a foto de câmera de 500 KB em JPEG novo, com lado maior de até 2560px e a orientação do EXIF", async () => {
    const { bitmapOptions, encoded } = stubImageDecoding("bitmap", { width: 4032, height: 3024 });
    const original = bigFile("IMG_0004.jpeg", 500_000);

    const result = await preparePhoto(original);

    expect(result).not.toBe(original);
    expect(bitmapOptions).toEqual([{ imageOrientation: "from-image" }]);
    expect(Math.max(encoded.at(-1)!.width, encoded.at(-1)!.height)).toBe(MAX_SIDE);
    expect(result.type).toBe("image/jpeg");
    expect(result.name).toBe("IMG_0004.jpg");
    expect(result.size).toBeLessThanOrEqual(BACKEND_LIMIT_BYTES);
  });

  it("regrava pelo canvas até a foto pequena que já cabe nos limites, para não levar os metadados do original", async () => {
    const { encoded } = stubImageDecoding("bitmap", { width: 1200, height: 900 });
    const original = bigFile("galeria.png", 300_000, "image/png");

    const result = await preparePhoto(original);

    expect(result).not.toBe(original);
    expect(encoded).toEqual([{ width: 1200, height: 900 }]);
    expect(result.type).toBe("image/jpeg");
  });

  it("falha em vez de devolver o arquivo original quando o navegador não gera o JPEG", async () => {
    stubImageDecoding("bitmap");
    HTMLCanvasElement.prototype.toBlob = function (callback) {
      callback(null);
    };

    await expect(preparePhoto(bigFile("IMG_0005.jpeg", 500_000))).rejects.toThrow();
  });
});
