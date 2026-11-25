import type { Macro, MacroSchedule, StepType } from "./types";

export const DAY_NAMES = ["일", "월", "화", "수", "목", "금", "토"];

export function formatSchedule(s?: MacroSchedule): string {
  if (!s) return "예약 실행 없음";
  if (s.kind === "daily") return `매일 ${s.time}`;
  if (s.kind === "once") {
    if (!s.date) return `한 번 ${s.time}`;
    const d = new Date(`${s.date}T00:00:00`);
    return `${d.getMonth() + 1}/${d.getDate()}(${DAY_NAMES[d.getDay()]}) ${s.time} 한 번`;
  }
  const days = [...(s.weekdays ?? [])].sort((a, b) => a - b);
  if (days.length === 7) return `매일 ${s.time}`;
  if (days.length === 5 && days.every((d, i) => d === i + 1)) return `평일 ${s.time}`;
  if (days.length === 0) return `요일 미지정 ${s.time}`;
  return `매주 ${days.map((d) => DAY_NAMES[d]).join("·")} ${s.time}`;
}

// 서버(빌드)와 브라우저의 시간대가 달라도 같은 결과가 나오도록 한국 시간으로 고정
const KST = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Seoul",
  month: "numeric",
  day: "numeric",
  weekday: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const WEEKDAY_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function formatDateTime(iso: string): string {
  const parts = Object.fromEntries(KST.formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  const day = DAY_NAMES[WEEKDAY_EN.indexOf(parts.weekday)];
  return `${parts.month}/${parts.day}(${day}) ${parts.hour}:${parts.minute}`;
}

export function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

export const STEP_TYPE_LABEL: Record<StepType, string> = {
  navigate: "이동",
  click: "클릭",
  type: "입력",
  select: "선택",
  press: "키",
  wait: "대기",
  launch: "앱 열기",
  tap: "누르기",
  longpress: "길게",
  swipe: "밀기",
  back: "뒤로",
};

/** 화면에 보여 줄 상태: 엔진 상태 + 예약 여부를 합친 값 */
export type DisplayStatus = "draft" | "ready" | "scheduled" | "running" | "error";

export function displayStatus(m: Macro): DisplayStatus {
  if (m.status === "ready" && m.schedule?.enabled) return "scheduled";
  return m.status;
}

export const STATUS_LABEL: Record<DisplayStatus, string> = {
  draft: "임시 저장",
  ready: "준비됨",
  scheduled: "예약 실행",
  running: "실행 중",
  error: "확인 필요",
};

/** 매크로 아이콘: 이름의 키워드로 고르고, 없으면 첫 글자 */
export function macroIcon(m: Pick<Macro, "name">): string {
  const n = m.name;
  if (/필라테스|요가/.test(n)) return "🧘";
  if (/헬스|PT|운동|짐/i.test(n)) return "🏋️";
  if (/수영/.test(n)) return "🏊";
  if (/골프/.test(n)) return "⛳";
  if (/테니스|배드민턴/.test(n)) return "🎾";
  if (/수강|강좌|신청/.test(n)) return "📝";
  if (/식당|맛집|예약/.test(n)) return "📅";
  return n.trim().charAt(0) || "M";
}
