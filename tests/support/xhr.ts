export interface XhrReply {
  status: number;
  offline?: boolean;
  body?: string;
  headers?: Record<string, string>;
}

export interface SentXhr {
  method: string;
  url: string;
  form: FormData;
}

const ORIGINAL_XHR = globalThis.XMLHttpRequest;

export function installFakeXhr(answer: (request: { method: string; url: string }) => XhrReply): SentXhr[] {
  const sent: SentXhr[] = [];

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
      const reply = answer({ method: this.method, url: this.url });
      if (reply.offline) {
        setTimeout(() => this.onerror?.(), 0);
        return;
      }
      this.status = reply.status;
      this.responseText = reply.body ?? "";
      this.headers = reply.headers ?? {};
      setTimeout(() => this.onload?.(), 0);
    }
  }

  globalThis.XMLHttpRequest = FakeXhr as unknown as typeof XMLHttpRequest;
  return sent;
}

export function restoreXhr() {
  globalThis.XMLHttpRequest = ORIGINAL_XHR;
}
