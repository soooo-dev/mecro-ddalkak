"use client";

import { useEffect } from "react";
import type { Macro } from "@/lib/types";
import { extension } from "@/lib/extension";
import { scheduledItems } from "@/lib/macro/schedule";

/** 화면에 보이는 매크로 목록 기준으로 확장의 예약을 맞춥니다. 화면에는 아무것도 그리지 않아요. */
export function ScheduleSync({ macros }: { macros: Macro[] }) {
  useEffect(() => {
    extension.syncSchedules(scheduledItems(macros)).catch(() => {});
  }, [macros]);
  return null;
}
