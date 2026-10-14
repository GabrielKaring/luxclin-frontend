import { bigFile, restoreImageDecoding, stubImageDecoding } from "../../../../tests/support/image";

const UPLOAD_URL = "/api/proxy/api/v1/appointments/a1/records/r1/photos";
const REFRESH_URL = "http://app.test/api/auth/refresh-token";
const ORIGINAL_APP_URL = process.env.NEXT_PUBLIC_APP_URL;
const ORIGINAL_XHR = globalThis.XMLHttpRequest;

type Reply = { status: number; body?: string; headers?: Record<string, string> };

let replies: Reply[];
let sent: { method: string; url: string; form: FormData }[];
let refreshes: number;

// Responde na ordem da fila, sem rede. Não emite progresso de upload nem dispara onerror/ontimeout.
class FakeXhr {
  status = 0;
  responseText = "";
  withCredentials = false;
  timeout = 0;
  upload: { onprogress: ((event: ProgressEvent) => void) | null } = { onprogress: null };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  ontimeout: (() => void) | null = null;
  private method = "";
  private url = "";
  private headers: Record<string, string> = {};

  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }

  getResponseHeader(name: string): string | null {
    return this.headers[name] ?? null;
  }

  send(form: FormData) {
    sent.push({ method: this.method, url: this.url, form });
    const reply =
      this.method === "POST" && this.url === UPLOAD_URL ? replies.shift() ?? { status: 500 } : { status: 404 };
    this.status = reply.status;
    this.responseText = reply.body ?? "";
    this.headers = reply.headers ?? {};
    setTimeout(() => this.onload?.(), 0);
  }
}

function photo(name: string): File {
  return new File([new Uint8Array(10)], name, { type: "image/png" });
}

async function upload(): Promise<void> {
  const { uploadPhotos } = await import("./uploadPhotos");

  return uploadPhotos({ appointmentId: "a1", recordId: "r1", files: [photo("a.png"), photo("b.png")], type: "before" });
}

beforeEach(() => {
  process.env.NEXT_PUBLIC_APP_URL = "http://app.test";
  jest.resetModules();
  replies = [];
  sent = [];
  refreshes = 0;
  globalThis.XMLHttpRequest = FakeXhr as unknown as typeof XMLHttpRequest;
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    if (String(input) === REFRESH_URL && init?.method === "POST") {
      refreshes += 1;
      return { status: 204, ok: true } as Response;
    }
    return { status: 404, ok: false } as Response;
  }) as typeof fetch;
});

afterEach(() => restoreImageDecoding());

afterAll(() => {
  globalThis.XMLHttpRequest = ORIGINAL_XHR;
  if (ORIGINAL_APP_URL === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
  else process.env.NEXT_PUBLIC_APP_URL = ORIGINAL_APP_URL;
});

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

    sent = [];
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

  test("reduz as fotos grandes uma de cada vez e as envia num único POST na ordem escolhida", async () => {
    replies = [{ status: 201 }];
    stubImageDecoding("bitmap");
    const decode = globalThis.createImageBitmap as jest.Mock;
    const decoded = decode.getMockImplementation()!;
    let open = 0;
    let peak = 0;
    decode.mockImplementation(async (...args: unknown[]) => {
      open += 1;
      peak = Math.max(peak, open);
      await new Promise((resolve) => setTimeout(resolve, 20));
      const bitmap = await decoded(...args);
      return { ...bitmap, close: () => (open -= 1) };
    });
    const { uploadPhotos } = await import("./uploadPhotos");

    await uploadPhotos({
      appointmentId: "a1",
      recordId: "r1",
      type: "after",
      files: ["a.jpeg", "b.jpeg", "c.jpeg"].map((name) => bigFile(name, 2_000_000)),
    });

    expect(peak).toBe(1);
    expect(sent).toHaveLength(1);
    expect(sent[0].form.get("type")).toBe("after");
    expect((sent[0].form.getAll("photos[]") as File[]).map((file) => file.name)).toEqual(["a.jpg", "b.jpg", "c.jpg"]);
  });
});
