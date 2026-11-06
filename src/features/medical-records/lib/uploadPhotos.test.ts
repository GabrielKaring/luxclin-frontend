import { installFakeXhr, restoreXhr, type SentXhr, type XhrReply } from "../../../../tests/support/xhr";
import { bigFile, restoreImageDecoding, stubImageDecoding } from "../../../../tests/support/image";

const UPLOAD_URL = "/api/proxy/api/v1/appointments/a1/records/r1/photos";
const REFRESH_URL = "/api/auth/refresh-token";

let replies: XhrReply[];
let sent: SentXhr[];
let refreshes: number;

function photo(name: string): File {
  return new File([new Uint8Array(10)], name, { type: "image/png" });
}

async function upload(): Promise<void> {
  const { uploadPhotos } = await import("./uploadPhotos");

  return uploadPhotos({ appointmentId: "a1", recordId: "r1", files: [photo("a.png"), photo("b.png")], type: "before" });
}

beforeEach(() => {
  jest.resetModules();
  replies = [];
  refreshes = 0;
  sent = installFakeXhr(({ method, url }) =>
    method === "POST" && url === UPLOAD_URL ? replies.shift() ?? { status: 500 } : { status: 404 },
  );
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    if (String(input) === REFRESH_URL && init?.method === "POST") {
      refreshes += 1;
      return { status: 204, ok: true } as Response;
    }
    return { status: 404, ok: false } as Response;
  }) as typeof fetch;
});

afterEach(() => restoreImageDecoding());

afterAll(() => restoreXhr());

describe("uploadPhotos", () => {
  test("envia o tipo e as fotos no prontuário do atendimento", async () => {
    replies = [{ status: 201 }];

    await upload();

    expect(sent).toHaveLength(1);
    expect(sent[0].form.get("type")).toBe("before");
    expect((sent[0].form.getAll("photos[]") as File[]).map((file) => file.name)).toEqual(["a.png", "b.png"]);
  });

  test("no 401 renova a sessão e reenvia uma única vez", async () => {
    replies = [{ status: 401 }, { status: 201 }];
    await expect(upload()).resolves.toBeUndefined();
    expect([sent.length, refreshes]).toEqual([2, 1]);

    sent.length = 0;
    replies = [{ status: 401 }, { status: 401, body: JSON.stringify({ message: "Não autenticado." }) }];
    await expect(upload()).rejects.toThrow("Não autenticado.");
    expect([sent.length, refreshes]).toEqual([2, 2]);
  });

  test("429 pede para esperar o Retry-After, e outro erro mostra a mensagem do servidor ou a genérica", async () => {
    replies = [{ status: 429, headers: { "Retry-After": "120" } }];
    await expect(upload()).rejects.toThrow(
      "Muitas requisições em pouco tempo. Aguarde 2 minutos antes de tentar de novo.",
    );

    replies = [{ status: 422, body: JSON.stringify({ message: "Arquivo acima do limite." }) }];
    await expect(upload()).rejects.toThrow("Arquivo acima do limite.");

    replies = [{ status: 502, body: "<html>Bad Gateway</html>" }];
    await expect(upload()).rejects.toThrow("Erro ao enviar as fotos.");
  });

  test("erro do servidor mostra a mensagem genérica sem expor a exceção crua, e o 503 mantém o code", async () => {
    const rawException =
      "Unable to write file at location: photos/r1/a.png. Error retrieving credentials from the instance profile metadata service (http://169.254.169.254/latest/meta-data/iam/security-credentials/)";
    replies = [{ status: 500, body: JSON.stringify({ code: "INTERNAL_ERROR", message: rawException }) }];
    const crashed = await upload().catch((error: Error) => error);

    replies = [{ status: 503, body: JSON.stringify({ code: "SERVICE_UNAVAILABLE", message: rawException }) }];
    const unavailable = await upload().catch((error: Error) => error);

    expect(crashed).toMatchObject({ status: 500, message: "Erro ao enviar as fotos." });
    expect(unavailable).toMatchObject({ status: 503, message: "Erro ao enviar as fotos.", code: "SERVICE_UNAVAILABLE" });
  });

  test("sem conexão falha com o erro de rede em português", async () => {
    replies = [{ status: 0, offline: true }];
    const { NetworkError } = await import("@/shared/api");

    const sending = upload();
    await expect(sending).rejects.toBeInstanceOf(NetworkError);
    await expect(sending).rejects.toThrow("Não foi possível falar com o servidor. Verifique a conexão.");
  });

  test("envia as fotos já preparadas como recebeu, sem decodificar nem regravar de novo", async () => {
    replies = [{ status: 201 }];
    stubImageDecoding("bitmap");
    const { uploadPhotos } = await import("./uploadPhotos");

    await uploadPhotos({
      appointmentId: "a1",
      recordId: "r1",
      type: "after",
      files: [bigFile("a.jpeg", 2_000_000), bigFile("b.jpeg", 3_000_000)],
    });

    const sentPhotos = sent[0].form.getAll("photos[]") as File[];
    expect(sentPhotos.map((file) => [file.name, file.size])).toEqual([
      ["a.jpeg", 2_000_000],
      ["b.jpeg", 3_000_000],
    ]);
    expect(globalThis.createImageBitmap).not.toHaveBeenCalled();
  });
});
