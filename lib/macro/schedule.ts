import type { Macro, MacroSchedule } from "../types";

const DAYS = ["일", "월", "화", "수", "목", "금", "토"];

/** "매주 월·수 07:00" 같은 사람이 읽는 예약 설명 */
export function describeSchedule(s?: MacroSchedule): string {
  if (!s || !s.enabled) return "예약 없음";
  const t = s.time.slice(0, 5);
  if (s.kind === "once") return `${s.date} ${t} 한 번`;
  if (s.kind === "daily") return `매일 ${t}`;
  return `매주 ${(s.weekdays ?? []).map((d) => DAYS[d]).join("·")} ${t}`;
}

export const WEEKDAY_NAMES = DAYS;

/** 예약이 켜진 매크로만 골라 확장에 넘길 목록을 만듭니다. */
export function scheduledItems(macros: Macro[]) {
  return macros.filter((m) => m.schedule?.enabled).map((macro) => ({ macro }));
}
