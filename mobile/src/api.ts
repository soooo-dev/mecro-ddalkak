// 웹앱 API (app/api/macros) 를 부르는 도우미. 웹과 같은 서버에 저장하니 목록이 공유돼요.
import type { Macro, MacroRun } from "./types";
import { getServer } from "./settings";

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const base = await getServer();
  let res: Response;
  try {
    res = await fetch(base + path, {
      ...init,
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    });
  } catch {
    throw new Error("서버에 연결하지 못했어요. 설정에서 주소를 확인해 주세요.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || `요청 실패 (${res.status})`);
  return data as T;
}

export type MacroInput = Partial<Omit<Macro, "id" | "createdAt" | "updatedAt" | "lastRun">>;

export const macrosApi = {
  list: () => call<{ macros: Macro[] }>("/api/macros").then((d) => d.macros),
  get: (id: string) => call<{ macro: Macro }>(`/api/macros/${id}`).then((d) => d.macro),
  create: (input: MacroInput) =>
    call<{ macro: Macro }>("/api/macros", { method: "POST", body: JSON.stringify(input) }).then((d) => d.macro),
  update: (id: string, input: MacroInput) =>
    call<{ macro: Macro }>(`/api/macros/${id}`, { method: "PUT", body: JSON.stringify(input) }).then((d) => d.macro),
  remove: (id: string) => call<{ ok: true }>(`/api/macros/${id}`, { method: "DELETE" }),
  reportRun: (id: string, run: Partial<MacroRun>) =>
    call<{ macro: Macro }>(`/api/macros/${id}/runs`, { method: "POST", body: JSON.stringify(run) })
      .then((d) => d.macro)
      .catch(() => undefined),
};

export const rid = (prefix: string) => `${prefix}_${Math.random().toString(36).slice(2, 12)}`;

// React Native 의 URL 구현은 일부만 있어서 직접 나눕니다.
const URL_RE = /^(https?):\/\/([^/?#\s]+)([^\s]*)$/i;

export function hostOf(url: string): string {
  const m = URL_RE.exec(url);
  return m ? m[2] : url;
}

export function normalizeUrl(input: string): string | null {
  let s = input.trim();
  if (!s) return null;
  if (!/^https?:\/\//i.test(s)) s = "https://" + s;
  const m = URL_RE.exec(s);
  if (!m || !/^[\w.-]+(:\d+)?$/.test(m[2])) return null;
  return `${m[1].toLowerCase()}://${m[2]}${m[3] || "/"}`;
}

export function formatDate(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${p(d.getHours())}:${p(d.getMinutes())}`;
}
