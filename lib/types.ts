// 매크로 딸깍 공용 데이터 모델.
// UI와 엔진(녹화/저장/실행)이 함께 쓰는 타입입니다. 필드를 바꿀 때는 양쪽을 같이 맞춰 주세요.

export type StepType =
  | "navigate" // 페이지 이동
  | "click" // 요소 클릭
  | "type" // 입력란에 텍스트 입력
  | "select" // 드롭다운 선택
  | "press" // 키 입력 (Enter 등)
  | "wait" // 대기
  // ---- 휴대폰 앱(안드로이드) 매크로 ----
  | "launch" // 앱 열기 (value: 패키지 이름)
  | "tap" // 화면 누르기
  | "longpress" // 길게 누르기
  | "swipe" // 밀기 (point → to)
  | "back"; // 뒤로 가기 버튼

/** 화면 위치. 화면 크기에 대한 비율(0~1)이라 해상도가 달라도 같은 자리를 가리켜요. */
export interface ScreenPoint {
  x: number;
  y: number;
}

export interface Step {
  id: string;
  type: StepType;
  /** 사람이 읽는 설명. 예: "'예약하기' 버튼 클릭" */
  label: string;
  /** 대표 CSS 선택자 */
  selector?: string;
  /** 대표 선택자가 실패할 때 차례로 시도할 후보들 (text=, aria=, xpath= 접두사 가능) */
  fallbackSelectors?: string[];
  /** type/select: 입력값, press: 키 이름, navigate: 이동할 URL */
  value?: string;
  /** 이 값이 변수로 지정되었다면 변수 이름 (실행 시 사용자가 바꿀 수 있음) */
  variable?: string;
  /** wait: 대기 시간(ms) */
  waitMs?: number;
  /** 녹화될 때의 페이지 URL */
  pageUrl?: string;
  /** 앱 매크로: 누른 위치. 선택자로 요소를 못 찾는 앱(게임 엔진, 그림으로 된 화면)에서 씁니다. */
  point?: ScreenPoint;
  /** 앱 매크로 swipe: 끝 위치 */
  to?: ScreenPoint;
  /** 앱 매크로 swipe/longpress: 누르고 있는 시간(ms) */
  durationMs?: number;
}

/** web: 웹사이트(크롬 확장), android: 휴대폰 앱(PC 연결 도우미 + ADB) */
export type MacroPlatform = "web" | "android";
/** 앱 매크로를 누가 돌리는지: 휴대폰 도우미 앱(phone) 또는 PC 도우미(pc). 없으면 pc */
export type MacroRunner = "phone" | "pc";

export interface MacroVariable {
  name: string;
  label: string;
  defaultValue: string;
  /** 비밀번호처럼 저장하지 않고 실행 때마다 입력받는 값 */
  secret?: boolean;
}

export interface MacroSchedule {
  enabled: boolean;
  kind: "once" | "daily" | "weekly";
  /** "HH:mm" (사용자 로컬 시간) */
  time: string;
  /** kind=once 일 때 "YYYY-MM-DD" */
  date?: string;
  /** kind=weekly 일 때 0(일)~6(토) */
  weekdays?: number[];
}

export type MacroStatus = "draft" | "ready" | "running" | "error";

export interface MacroRun {
  id: string;
  startedAt: string;
  finishedAt?: string;
  status: "running" | "success" | "failed";
  /** 실패한 단계 번호 (0부터) */
  failedStep?: number;
  message?: string;
}

export interface Macro {
  id: string;
  name: string;
  description?: string;
  /** 어디서 도는 매크로인지. 없으면 web */
  platform?: MacroPlatform;
  /** 앱 매크로를 실행·예약하는 쪽 */
  runner?: MacroRunner;
  /** 매크로가 시작되는 페이지. 앱 매크로는 android-app://패키지이름 */
  targetUrl: string;
  steps: Step[];
  variables: MacroVariable[];
  schedule?: MacroSchedule;
  lastRun?: MacroRun;
  status: MacroStatus;
  createdAt: string;
  updatedAt: string;
}
