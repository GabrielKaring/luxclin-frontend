"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  CHECKOUT_POLL_INTERVAL_MS,
  CHECKOUT_POLL_TIMEOUT_MS,
  DASHBOARD_HREF,
} from "../lib/checkoutReturn";
import { isSubscriptionActive } from "../lib/subscription";
import { useSubscription } from "./useSubscription";
import { useVerifyCheckout } from "./useVerifyCheckout";

export type CheckoutReturnPhase = "polling" | "timed-out" | "unconfirmed" | "confirmed";

export function useCheckoutReturn() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [openedAt] = useState(Date.now);
  const [timedOut, setTimedOut] = useState(false);
  const subscription = useSubscription({
    refetchInterval: timedOut ? false : CHECKOUT_POLL_INTERVAL_MS,
  });
  const verify = useVerifyCheckout();

  const confirmed =
    subscription.dataUpdatedAt >= openedAt && isSubscriptionActive(subscription.data);

  useEffect(() => {
    const timer = window.setTimeout(() => setTimedOut(true), CHECKOUT_POLL_TIMEOUT_MS);

    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!confirmed) return;

    void queryClient.invalidateQueries({ queryKey: ["me"] });
    router.refresh();
    router.replace(DASHBOARD_HREF);
  }, [confirmed, queryClient, router]);

  let phase: CheckoutReturnPhase = "timed-out";

  if (confirmed) phase = "confirmed";
  else if (!timedOut) phase = "polling";
  else if (verify.isSuccess && !isSubscriptionActive(verify.data)) phase = "unconfirmed";

  return { phase, verify };
}
