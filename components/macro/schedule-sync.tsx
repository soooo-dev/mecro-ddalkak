"use client";

import { useEffect } from "react";
import type { Macro } from "@/lib/types";
import { extension } from "@/lib/extension";
import { agent } from "@/lib/agent";
import { scheduledItems } from "@/lib/macro/schedule";

/** 화면에 보이는 매크로 목록 기준으로 예약을 맞춥니다. 웹 매크로는 확장, 앱 매크로는 휴대폰 도우미로 가요. */
export function ScheduleSync({ macros }: { macros: Macro[] }) {
  useEffect(() => {
    extension.syncSchedules(scheduledItems(macros, "web")).catch(() => {});
    agent.syncSchedules(scheduledItems(macros, "android")).catch(() => {});
  }, [macros]);
  return null;
}
