import type { Macro } from "../types";

export const isAppMacro = (m: Pick<Macro, "platform">) => m.platform === "android";

/** 예약이 켜진 매크로만 골라 넘길 목록을 만듭니다. 웹 매크로는 크롬 확장, 앱 매크로는 휴대폰 도우미가 맡아요. */
export function scheduledItems(macros: Macro[], target: "web" | "android" = "web") {
  return macros
    .filter((m) => m.schedule?.enabled && (target === "android") === isAppMacro(m))
    .map((macro) => ({ macro }));
}
