// 화면이 몇 개 안 돼서 라이브러리 없이 간단한 스택으로 이동합니다.
export type Route = { name: "home" } | { name: "record" } | { name: "macro"; id: string } | { name: "settings" };

export interface Nav {
  push: (r: Route) => void;
  back: () => void;
  /** 지금 화면을 바꿔 끼웁니다 (예: 저장 후 상세 화면으로) */
  replace: (r: Route) => void;
}
