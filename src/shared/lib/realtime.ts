import type Echo from "laravel-echo";
import type { Channel, ChannelAuthorizationCallback } from "pusher-js";
import { api } from "@/shared/api";

type Realtime = Echo<"reverb">;

type ChannelAuthorization = { auth: string };

let connection: Promise<Realtime> | null = null;

async function authorizeChannel(
  socketId: string,
  channelName: string
): Promise<ChannelAuthorization> {
  const response = await api("/api/proxy/api/v1/broadcasting/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ socket_id: socketId, channel_name: channelName }),
  });

  if (!response.ok) throw new Error(`Canal ${channelName} recusado (${response.status}).`);

  return (await response.json()) as ChannelAuthorization;
}

function channelAuthorizer(channel: Channel) {
  return {
    authorize: (socketId: string, callback: ChannelAuthorizationCallback) => {
      authorizeChannel(socketId, channel.name).then(
        (authorization) => callback(null, authorization),
        (error: unknown) =>
          callback(error instanceof Error ? error : new Error(String(error)), null)
      );
    },
  };
}

async function connect(key: string, host: string): Promise<Realtime> {
  const [{ default: EchoClient }, { default: Pusher }] = await Promise.all([
    import("laravel-echo"),
    import("pusher-js"),
  ]);

  const port = Number(process.env.NEXT_PUBLIC_REVERB_PORT) || undefined;
  const scheme = process.env.NEXT_PUBLIC_REVERB_SCHEME?.trim() || "https";

  return new EchoClient({
    broadcaster: "reverb",
    key,
    wsHost: host,
    wsPort: port ?? 80,
    wssPort: port ?? 443,
    forceTLS: scheme === "https",
    enabledTransports: ["ws", "wss"],
    Pusher,
    authorizer: channelAuthorizer,
  });
}

export function realtime(): Promise<Realtime> | null {
  if (typeof window === "undefined") return null;

  const key = process.env.NEXT_PUBLIC_REVERB_KEY?.trim();
  const host = process.env.NEXT_PUBLIC_REVERB_HOST?.trim();
  if (!key || !host) return null;

  connection ??= connect(key, host).catch((error: unknown) => {
    connection = null;
    throw error;
  });

  return connection;
}
