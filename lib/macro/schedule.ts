import type { Macro } from "../types";

export const isAppMacro = (m: Pick<Macro, "platform">) => m.platform === "android";
/** 휴대폰 도우미 앱에서 녹화해 휴대폰이 직접 돌리는 앱 매크로 */
export const isPhoneMacro = (m: Pick<Macro, "platform" | "runner">) => isAppMacro(m) && m.runner === "phone";

/** 예약이 켜진 매크로만 골라 넘길 목록을 만듭니다. 웹 매크로는 크롬 확장, 앱 매크로는 PC 도우미가 맡아요. 휴대폰 앱이 돌리는 매크로는 휴대폰이 직접 가져가요. */
export function scheduledItems(macros: Macro[], target: "web" | "android" = "web") {
  return macros
    .filter((m) => m.schedule?.enabled && (target === "android") === isAppMacro(m) && !isPhoneMacro(m))
    .map((macro) => ({ macro }));
}
