"use client";

// 웹앱 ↔ 휴대폰 도우미(agent/, 내 PC 에서 도는 작은 서버) 통신.
// 도우미는 127.0.0.1 에서만 열리고, 이 웹앱 주소에서 온 요청만 받아요.

import { useEffect, useState } from "react";
import type { Macro, Step } from "./types";
import type { Recording } from "./extension";

export const AGENT_URL = "http://127.0.0.1:17345";

async function call<T>(method: "GET" | "POST", path: string, body?: unknown, timeoutMs = 8000): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(AGENT_URL + path, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
      cache: "no-store",
    });
  } catch {
    throw new Error("휴대폰 도우미가 켜져 있지 않아요.");
  } finally {
    clearTimeout(timer);
  }
  const data = await res.json().catch(() => null);
  if (!data?.ok) throw new Error(data?.error || `도우미 오류 (${res.status})`);
  return data.data as T;
}

export interface AgentDevice {
  serial: string;
  state: string;
  model: string;
}

export interface AgentStatus {
  version: string;
  adb: { ok: boolean; error: string | null };
  devices: AgentDevice[];
  recording: boolean;
  running: string[];
}

export interface AgentRecordState {
  state: "idle" | "starting" | "recording" | "finished";
  package?: string;
  steps: Step[];
  recording: (Recording & { package: string }) | null;
}

export interface AgentRunProgress {
  runId: string;
  trigger: "manual" | "schedule";
  status: "running" | "success" | "failed";
  stepIndex: number;
  total: number;
  label?: string;
  message?: string;
}

export const agent = {
  status: () => call<AgentStatus>("GET", "/status", undefined, 3000),
  packages: (serial?: string) =>
    call<{ packages: string[] }>("GET", `/packages${serial ? `?serial=${encodeURIComponent(serial)}` : ""}`, undefined, 15000),
  startRecording: (opts: { serial?: string; package?: string }) =>
    call<{ package: string; steps: Step[] }>("POST", "/record/start", opts, 30000),
  record: () => call<AgentRecordState>("GET", "/record"),
  stopRecording: () => call<(Recording & { package: string }) | null>("POST", "/record/stop", {}, 30000),
  cancelRecording: () => call<null>("POST", "/record/cancel", {}),
  clearRecording: () => call<true>("POST", "/record/clear", {}),
  runMacro: (macro: Macro, variables: Record<string, string> = {}, serial?: string) =>
    call<{ started: true; runId: string }>("POST", "/run", { macro, variables, serial }),
  runProgress: (macroId: string) => call<AgentRunProgress | null>("GET", `/run?macroId=${encodeURIComponent(macroId)}`),
  /** 예약이 켜진 앱 매크로를 도우미에 넘깁니다. 변수 값(비밀번호 포함)은 내 PC 에만 저장돼요. */
  syncSchedules: (items: { macro: Macro; variables?: Record<string, string> }[]) =>
    call<{ scheduled: { macroId: string; name: string; nextRunAt: string }[] }>("POST", "/schedules", { items }),
};

export type AgentState = { state: "checking" } | { state: "missing" } | ({ state: "ready" } & AgentStatus);

/** 도우미가 켜져 있는지 2초마다 확인합니다. 켜지면 새로고침 없이 알아봐요. */
export function useAgent(intervalMs = 2000): AgentState {
  const [s, setS] = useState<AgentState>({ state: "checking" });
  useEffect(() => {
    let alive = true;
    const check = () =>
      agent.status().then(
        (st) => alive && setS({ state: "ready", ...st }),
        () => alive && setS({ state: "missing" }),
      );
    check();
    const t = setInterval(check, intervalMs);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [intervalMs]);
  return s;
}
