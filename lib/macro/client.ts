// 브라우저에서 매크로 API 를 부르는 작은 도우미들.
import type { Macro } from "../types";
import type { Recording } from "../extension";

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `요청 실패 (${res.status})`);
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
  scriptUrl: (id: string) => `/api/macros/${id}/script`,
};

/** 녹화 결과를 저장 전 매크로 초안으로 바꿉니다. */
export function draftFromRecording(rec: Recording): MacroInput {
  let host = rec.startUrl;
  try {
    host = new URL(rec.startUrl).host;
  } catch {}
  const steps = rec.steps;
  const variables = steps.some((s) => s.variable === "비밀번호")
    ? [{ name: "비밀번호", label: "비밀번호", defaultValue: "", secret: true }]
    : [];
  return { name: `${host} 매크로`, targetUrl: rec.startUrl, steps, variables };
}
