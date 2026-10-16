"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  CHECKOUT_POLL_INTERVAL_MS,
  CHECKOUT_POLL_TIMEOUT_MS,
  DASHBOARD_HREF,
} from "../lib/checkoutReturn";
import {
  forgetCheckoutExpectation,
  readCheckoutExpectation,
} from "../lib/checkoutExpectation";
import { isCheckoutConfirmed } from "../lib/subscription";
import { useSubscription } from "./useSubscription";
import { useVerifyCheckout } from "./useVerifyCheckout";

export type CheckoutReturnPhase = "polling" | "timed-out" | "unconfirmed" | "confirmed";

export function useCheckoutReturn() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [openedAt] = useState(Date.now);
  const [expectation] = useState(readCheckoutExpectation);
  const [timedOut, setTimedOut] = useState(false);
  const subscription = useSubscription({
    refetchInterval: timedOut ? false : CHECKOUT_POLL_INTERVAL_MS,
  });
  const verify = useVerifyCheckout();

  const confirmed =
    subscription.dataUpdatedAt >= openedAt &&
    isCheckoutConfirmed(subscription.data, expectation);

  useEffect(() => {
    const timer = window.setTimeout(() => setTimedOut(true), CHECKOUT_POLL_TIMEOUT_MS);

    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!confirmed) return;

    forgetCheckoutExpectation();
    void queryClient.invalidateQueries({ queryKey: ["me"] });
    router.refresh();
    router.replace(DASHBOARD_HREF);
  }, [confirmed, queryClient, router]);

  let phase: CheckoutReturnPhase = "timed-out";

  if (confirmed) phase = "confirmed";
  else if (!timedOut) phase = "polling";
  else if (verify.isSuccess && !isCheckoutConfirmed(verify.data, expectation)) {
    phase = "unconfirmed";
  }

  return { phase, verify };
}
