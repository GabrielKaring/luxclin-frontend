type ChannelAuthorization = { auth: string } | null;

type Authorizer = (channel: { name: string }) => {
  authorize: (socketId: string, callback: (error: Error | null, data: ChannelAuthorization) => void) => void;
};

// Não abre socket nem reproduz reconexão: o evento só chega pelo emit, de forma síncrona, ao listener do canal.
export class MockEcho {
  static readonly instances: MockEcho[] = [];

  subscribed: string[] = [];
  left: string[] = [];
  authorizations: Promise<ChannelAuthorization>[] = [];
  private readonly listeners = new Map<string, (payload: unknown) => void>();

  constructor(private readonly options: { authorizer: Authorizer }) {
    MockEcho.instances.push(this);
  }

  static current(): MockEcho | undefined {
    return MockEcho.instances.at(-1);
  }

  reset() {
    this.subscribed = [];
    this.left = [];
    this.authorizations = [];
    this.listeners.clear();
  }

  private(name: string) {
    this.subscribed.push(name);
    this.authorizations.push(
      new Promise((resolve) =>
        this.options.authorizer({ name: `private-${name}` }).authorize("socket-1", (_error, data) => resolve(data)),
      ),
    );
    const channel = {
      listen: (event: string, callback: (payload: unknown) => void) => {
        this.listeners.set(`${name}|${event}`, callback);
        return channel;
      },
    };
    return channel;
  }

  leave(name: string) {
    this.left.push(name);
    for (const key of [...this.listeners.keys()]) {
      if (key.startsWith(`${name}|`)) this.listeners.delete(key);
    }
  }

  emit(name: string, event: string, payload: unknown) {
    this.listeners.get(`${name}|${event}`)?.(payload);
  }
}

export function enableRealtime() {
  process.env.NEXT_PUBLIC_REVERB_KEY = "app-key";
  process.env.NEXT_PUBLIC_REVERB_HOST = "ws.example";
  MockEcho.instances.forEach((echo) => echo.reset());
}

export function disableRealtime() {
  delete process.env.NEXT_PUBLIC_REVERB_KEY;
  delete process.env.NEXT_PUBLIC_REVERB_HOST;
}
