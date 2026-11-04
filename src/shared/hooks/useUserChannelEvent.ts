"use client";

import { useEffect, useRef } from "react";
import { useMe } from "@/shared/hooks/useMe";
import { realtime } from "@/shared/lib/realtime";

const channelListeners = new Map<string, number>();

function holdChannel(channel: string): void {
  channelListeners.set(channel, (channelListeners.get(channel) ?? 0) + 1);
}

function releaseChannel(channel: string): boolean {
  const remaining = (channelListeners.get(channel) ?? 1) - 1;
  if (remaining > 0) {
    channelListeners.set(channel, remaining);
    return false;
  }

  channelListeners.delete(channel);
  return true;
}

export function useUserChannelEvent<Payload>(
  event: string,
  onEvent: (payload: Payload) => void
): void {
  const userId = useMe().data?.data.id;
  const handler = useRef(onEvent);

  useEffect(() => {
    handler.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    const connection = userId ? realtime() : null;
    if (!connection) return;

    const name = `users.${userId}`;
    const listener = (payload: Payload) => handler.current(payload);
    let subscribed = true;
    let stop: (() => void) | null = null;

    connection.then(
      (echo) => {
        if (!subscribed) return;

        holdChannel(name);
        const channel = echo.private(name).listen(event, listener);
        stop = () => {
          channel.stopListening(event, listener);
          if (releaseChannel(name)) echo.leave(name);
        };
      },
      () => undefined
    );

    return () => {
      subscribed = false;
      stop?.();
    };
  }, [userId, event]);
}
