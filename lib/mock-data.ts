// 화면 개발용 목업 데이터. 엔진(lib/macro/*, /api/macros)이 연결되면
// 아래 헬퍼(listMacros, getMacro)만 실제 데이터 소스로 바꾸면 됩니다.
import type { Macro, Step } from "./types";

const pilatesSteps: Step[] = [
  { id: "s1", type: "navigate", label: "필라테스 예약 사이트 열기", value: "https://booking.example-pilates.kr/login" },
  { id: "s2", type: "type", label: "아이디 입력", selector: "#user-id", value: "bumsoo" },
  { id: "s3", type: "type", label: "비밀번호 입력", selector: "#password", value: "••••••••" },
  { id: "s4", type: "click", label: "'로그인' 버튼 클릭", selector: "button[type=submit]" },
  { id: "s5", type: "click", label: "'수업 예약' 메뉴 클릭", selector: "nav a[href='/reserve']" },
  { id: "s6", type: "select", label: "강사 선택", selector: "#instructor", value: "김지은", variable: "instructor" },
  { id: "s7", type: "click", label: "목요일 19:00 리포머 수업 선택", selector: ".slot[data-time='19:00']", fallbackSelectors: ["text=19:00 리포머"] },
  { id: "s8", type: "click", label: "'예약하기' 버튼 클릭", selector: "#reserve-btn", fallbackSelectors: ["text=예약하기"] },
];

const gymSteps: Step[] = [
  { id: "g1", type: "navigate", label: "헬스장 PT 예약 페이지 열기", value: "https://gym.example.com/pt" },
  { id: "g2", type: "click", label: "'카카오로 로그인' 클릭", selector: ".btn-kakao" },
  { id: "g3", type: "wait", label: "페이지 로딩 기다리기", waitMs: 1500 },
  { id: "g4", type: "click", label: "다음 주 월요일 선택", selector: ".calendar .next-mon" },
  { id: "g5", type: "click", label: "07:00 타임 선택", selector: ".time[data-v='07:00']" },
  { id: "g6", type: "click", label: "'예약 확정' 클릭", selector: "#confirm" },
];

const courseSteps: Step[] = [
  { id: "c1", type: "navigate", label: "문화센터 수강신청 페이지 열기", value: "https://culture.example.org/apply" },
  { id: "c2", type: "type", label: "강좌 검색", selector: "#search", value: "수영 초급", variable: "course" },
  { id: "c3", type: "press", label: "Enter 키 누르기", value: "Enter" },
  { id: "c4", type: "click", label: "첫 번째 검색 결과 선택", selector: ".result:first-child" },
  { id: "c5", type: "click", label: "'신청하기' 클릭", selector: "#apply" },
];

export const mockMacros: Macro[] = [
  {
    id: "pilates-thu",
    name: "목요일 저녁 필라테스 예약",
    description: "매주 월요일 오전 9시 예약 오픈에 맞춰 목요일 19시 리포머 수업을 잡아요.",
    targetUrl: "https://booking.example-pilates.kr",
    steps: pilatesSteps,
    variables: [{ name: "instructor", label: "강사", defaultValue: "김지은" }],
    schedule: { enabled: true, kind: "weekly", time: "09:00", weekdays: [1] },
    lastRun: {
      id: "r1",
      startedAt: "2026-11-24T09:00:01+09:00",
      finishedAt: "2026-11-24T09:00:05+09:00",
      status: "success",
      message: "11/27(목) 19:00 예약 완료",
    },
    status: "ready",
    createdAt: "2026-11-02T10:12:00+09:00",
    updatedAt: "2026-11-20T08:30:00+09:00",
  },
  {
    id: "gym-pt",
    name: "헬스장 아침 PT 예약",
    description: "다음 주 월요일 07시 PT 타임을 예약해요.",
    targetUrl: "https://gym.example.com",
    steps: gymSteps,
    variables: [],
    schedule: { enabled: false, kind: "weekly", time: "22:00", weekdays: [5] },
    lastRun: {
      id: "r4",
      startedAt: "2026-11-21T22:00:00+09:00",
      finishedAt: "2026-11-21T22:00:05+09:00",
      status: "success",
      message: "12/1(월) 07:00 예약 완료",
    },
    status: "ready",
    createdAt: "2026-11-15T21:40:00+09:00",
    updatedAt: "2026-11-15T21:40:00+09:00",
  },
  {
    id: "swim-course",
    name: "수영 초급반 수강신청",
    description: "문화센터 수강신청이 열리면 바로 신청해요.",
    targetUrl: "https://culture.example.org",
    steps: courseSteps,
    variables: [{ name: "course", label: "강좌 이름", defaultValue: "수영 초급" }],
    schedule: { enabled: true, kind: "once", time: "10:00", date: "2026-12-01" },
    lastRun: {
      id: "r5",
      startedAt: "2026-11-22T10:00:00+09:00",
      finishedAt: "2026-11-22T10:00:08+09:00",
      status: "failed",
      failedStep: 3,
      message: "검색 결과를 찾지 못했어요",
    },
    status: "error",
    createdAt: "2026-11-20T14:05:00+09:00",
    updatedAt: "2026-11-22T10:00:08+09:00",
  },
];

export async function listMacros(): Promise<Macro[]> {
  return mockMacros;
}

export async function getMacro(id: string): Promise<Macro | undefined> {
  return mockMacros.find((m) => m.id === id);
}

/** 녹화 화면에서 확장 프로그램이 넘겨줬다고 가정하는 단계들 */
export const mockRecordedSteps: Step[] = [
  { id: "n1", type: "navigate", label: "예약 사이트 열기", value: "https://studio.example.kr" },
  { id: "n2", type: "click", label: "'로그인' 링크 클릭", selector: "a.login" },
  { id: "n3", type: "type", label: "아이디 입력", selector: "#user-id", value: "bumsoo" },
  { id: "n4", type: "type", label: "비밀번호 입력", selector: "#password", value: "••••••••" },
  { id: "n5", type: "click", label: "'로그인' 버튼 클릭", selector: "button[type=submit]" },
  { id: "n6", type: "click", label: "'수업 예약' 메뉴 클릭", selector: "nav a.reserve" },
  { id: "n7", type: "select", label: "수업 종류 선택", selector: "#class-type", value: "리포머 그룹" },
  { id: "n8", type: "click", label: "토요일 10:00 수업 선택", selector: ".slot[data-time='10:00']" },
  { id: "n9", type: "click", label: "'예약하기' 버튼 클릭", selector: "#reserve-btn" },
];
