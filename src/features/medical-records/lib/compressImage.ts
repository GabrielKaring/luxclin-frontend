/**
 * Comprime uma imagem no navegador antes do upload (RN02: máx. 1MB por foto).
 *
 * Redimensiona para caber em `maxDimension` px e reduz a qualidade JPEG de
 * forma iterativa até atingir o alvo de tamanho. Mantém o arquivo original
 * caso a compressão não seja suportada ou já esteja dentro do limite.
 */
const MAX_BYTES = 1_000_000;
const MAX_DIMENSION = 1600;

export async function compressImage(file: File): Promise<File> {
  if (typeof document === "undefined" || !file.type.startsWith("image/")) {
    return file;
  }

  if (file.size <= MAX_BYTES) {
    return file;
  }

  let bitmap: ImageBitmap | undefined;

  try {
    bitmap = await createImageBitmap(file);
    const scale = Math.min(MAX_DIMENSION / bitmap.width, MAX_DIMENSION / bitmap.height, 1);
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    // JPEG não tem canal alfa: sem isso, áreas transparentes de PNG viram fundo preto.
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);

    let quality = 0.9;
    let blob = await toBlob(canvas, quality);

    while (blob && blob.size > MAX_BYTES && quality > 0.4) {
      quality -= 0.15;
      blob = await toBlob(canvas, quality);
    }

    if (!blob) return file;

    const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
    return new File([blob], name, { type: "image/jpeg" });
  } catch {
    return file;
  } finally {
    // Libera o bitmap decodificado (evita picos de memória em lotes grandes).
    bitmap?.close();
  }
}

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/jpeg", quality);
  });
}
