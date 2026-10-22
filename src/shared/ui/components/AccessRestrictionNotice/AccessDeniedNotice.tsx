"use client";

import { accessRestriction } from "@/shared/lib/http-error";
import { LuxAccessDenied } from "../../primitives/lux-access-denied";
import { AccessRestrictionNotice } from "./index";

interface AccessDeniedNoticeProps {
  error: unknown;
  message?: string;
}

export function AccessDeniedNotice({ error, message }: Readonly<AccessDeniedNoticeProps>) {
  const restriction = accessRestriction(error);

  if (restriction) return <AccessRestrictionNotice restriction={restriction} />;

  return <LuxAccessDenied message={message} />;
}
