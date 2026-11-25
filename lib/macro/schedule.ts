import type { Macro } from "../types";

/** 예약이 켜진 매크로만 골라 확장에 넘길 목록을 만듭니다. */
export function scheduledItems(macros: Macro[]) {
  return macros.filter((m) => m.schedule?.enabled).map((macro) => ({ macro }));
}
