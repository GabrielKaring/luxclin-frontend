"use client";

import { useEffect, useRef } from "react";
import { useMe } from "@/shared/hooks/useMe";
import { realtime } from "@/shared/lib/realtime";
import type { ClientExport } from "@/shared/types/client-export";

export type ClientExportFinished = Pick<ClientExport, "id"> & { status: "ready" | "failed" };

export function useClientExportFinished(onFinished: (event: ClientExportFinished) => void): void {
  const userId = useMe().data?.data.id;
  const handler = useRef(onFinished);

  useEffect(() => {
    handler.current = onFinished;
  }, [onFinished]);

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
          .listen(".clients.export.finished", (event: ClientExportFinished) =>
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
