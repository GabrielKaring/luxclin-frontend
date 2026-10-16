import { bigFile, restoreImageDecoding, stubImageDecoding } from "../../../../tests/support/image";
import { compressImage } from "./compressImage";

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
