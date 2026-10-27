import { bigFile, restoreImageDecoding, stubImageDecoding } from "../../../../tests/support/image";
import { preparePhoto } from "./compressImage";

const BACKEND_LIMIT_BYTES = 4_000_000;
const MAX_SIDE = 2560;

afterEach(() => restoreImageDecoding());

describe("preparePhoto", () => {
  it.each(["bitmap", "img"] as const)(
    "regrava a foto de câmera de 500 KB em JPEG novo, com lado maior de até 2560px e a orientação do EXIF (decodificada por %s)",
    async (decoder) => {
      const { bitmapOptions, encoded } = stubImageDecoding(decoder, { width: 4032, height: 3024 });
      const original = bigFile("IMG_0004.jpeg", 500_000);

      const result = await preparePhoto(original);

      expect(result).not.toBe(original);
      expect(bitmapOptions).toEqual([{ imageOrientation: "from-image" }]);
      expect(Math.max(encoded.at(-1)!.width, encoded.at(-1)!.height)).toBe(MAX_SIDE);
      expect(result.type).toBe("image/jpeg");
      expect(result.name).toBe("IMG_0004.jpg");
      expect(result.size).toBeLessThanOrEqual(BACKEND_LIMIT_BYTES);
    },
  );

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
