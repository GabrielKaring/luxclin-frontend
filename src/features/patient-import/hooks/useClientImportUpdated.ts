"use client";

import { useEffect, useRef } from "react";
import { useMe } from "@/shared/hooks/useMe";
import { realtime } from "@/shared/lib/realtime";
import type { ClientImportStatus } from "../lib/clientImport";

export interface ClientImportUpdate {
  id: string;
  status: ClientImportStatus;
  processed: number;
  total: number;
}

export function useClientImportUpdated(onUpdate: (event: ClientImportUpdate) => void): void {
  const userId = useMe().data?.data.id;
  const handler = useRef(onUpdate);

  useEffect(() => {
    handler.current = onUpdate;
  }, [onUpdate]);

  useEffect(() => {
    const connection = userId ? realtime() : null;
    if (!connection) return;

    const channel = `users.${userId}`;
    let subscribed = true;
    let leave: (() => void) | null = null;

    connection.then(
      (echo) => {
        if (!subscribed) return;

        echo
          .private(channel)
          .listen(".clients.import.updated", (event: ClientImportUpdate) =>
            handler.current(event)
          );
        leave = () => echo.leave(channel);
      },
      () => undefined
    );

    return () => {
      subscribed = false;
      leave?.();
    };
  }, [userId]);
}
