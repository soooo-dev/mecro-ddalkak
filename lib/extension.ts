"use client";

// 웹앱 ↔ 크롬 확장(매크로 딸깍 레코더) 통신.
// 확장의 bridge.js 가 이 페이지의 window.postMessage 를 받아 확장으로 넘겨 줍니다.

import { useEffect, useState } from "react";
import type { Macro, Step } from "./types";

export interface Recording {
  startUrl: string;
  startedAt: string;
  finishedAt: string;
  steps: Step[];
}

export type ExtensionEvent =
  | { type: "READY"; version: string }
  | { type: "RECORDING_STARTED"; tabId: number; url: string; steps: Step[] }
  | { type: "RECORDING_STEP"; count: number; step: Step; steps: Step[] }
  | { type: "RECORDING_FINISHED"; recording: Recording }
  | { type: "RECORDING_CANCELED" }
  | {
      type: "RUN_PROGRESS";
      macroId: string;
      runId: string;
      total: number;
      trigger: "manual" | "schedule";
      status: "running" | "success" | "failed";
      stepIndex: number;
      label?: string;
      message?: string;
    };

export interface ScheduledInfo {
  macroId: string;
  name: string;
  nextRunAt: string;
}

let seq = 0;
const pending = new Map<string, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
const listeners = new Set<(e: ExtensionEvent) => void>();
let installed = false;

function install() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  window.addEventListener("message", (e) => {
    if (e.source !== window || !e.data || e.data.source !== "ddalkak-ext") return;
    const d = e.data;
    if (d.event) {
      listeners.forEach((l) => l(d.event));
      return;
    }
    const p = pending.get(d.id);
    if (!p) return;
    pending.delete(d.id);
    if (d.ok) p.resolve(d.data);
    else p.reject(new Error(d.error || "확장 프로그램 오류"));
  });
}

function request<T>(type: string, payload?: unknown, timeoutMs = 5000): Promise<T> {
  install();
  return new Promise<T>((resolve, reject) => {
    const id = `req_${Date.now()}_${++seq}`;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error("확장 프로그램이 응답하지 않아요. 설치되어 있는지 확인해 주세요."));
    }, timeoutMs);
    pending.set(id, {
      resolve: (v) => {
        clearTimeout(timer);
        resolve(v as T);
      },
      reject: (e) => {
        clearTimeout(timer);
        reject(e);
      },
    });
    window.postMessage({ source: "ddalkak-app", id, type, payload }, window.location.origin);
  });
}

export function onExtensionEvent(cb: (e: ExtensionEvent) => void): () => void {
  install();
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export interface ExtensionStatus {
  version: string;
  recording: boolean;
  running: string[];
}

export const extension = {
  ping: () => request<ExtensionStatus>("PING", undefined, 1500),
  startRecording: (url: string) => request<{ tabId: number }>("START_RECORDING", { url }),
  stopRecording: () => request<Recording | null>("STOP_RECORDING"),
  cancelRecording: () => request<null>("CANCEL_RECORDING"),
  getRecording: () => request<Recording | null>("GET_RECORDING"),
  clearRecording: () => request<true>("CLEAR_RECORDING"),
  /** 실행을 시작만 하고 바로 돌아옵니다. 진행 상황은 RUN_PROGRESS 이벤트로 옵니다. */
  runMacro: (macro: Macro, variables: Record<string, string> = {}) =>
    request<{ started: true }>("RUN_MACRO", { macro, variables }),
  /** 예약이 켜진 매크로 목록을 확장에 넘깁니다. 비밀 변수 값은 확장(이 브라우저)에만 저장됩니다. */
  syncSchedules: (items: { macro: Macro; variables?: Record<string, string> }[]) =>
    request<{ scheduled: ScheduledInfo[] }>("SYNC_SCHEDULES", { items }),
  getSchedules: () => request<{ scheduled: ScheduledInfo[] }>("GET_SCHEDULES"),
};

export type ExtensionState =
  | { state: "checking" }
  | { state: "missing" }
  | ({ state: "ready" } & ExtensionStatus);

/** 확장 프로그램 설치 여부와 상태를 알려 주는 훅. */
export function useExtension(): ExtensionState {
  const [s, setS] = useState<ExtensionState>({ state: "checking" });
  useEffect(() => {
    let alive = true;
    const check = async (tries: number) => {
      try {
        const st = await extension.ping();
        if (alive) setS({ state: "ready", ...st });
      } catch {
        if (!alive) return;
        if (tries > 0) setTimeout(() => check(tries - 1), 500);
        else setS({ state: "missing" });
      }
    };
    check(2);
    const off = onExtensionEvent((e) => {
      if (e.type === "READY") check(0);
      if (e.type === "RECORDING_STARTED") setS((p) => (p.state === "ready" ? { ...p, recording: true } : p));
      if (e.type === "RECORDING_FINISHED" || e.type === "RECORDING_CANCELED")
        setS((p) => (p.state === "ready" ? { ...p, recording: false } : p));
    });
    return () => {
      alive = false;
      off();
    };
  }, []);
  return s;
}

/** 특정 매크로의 실시간 실행 상태를 구독합니다. */
export function useRunProgress(macroId: string | undefined) {
  const [progress, setProgress] = useState<Extract<ExtensionEvent, { type: "RUN_PROGRESS" }> | null>(null);
  useEffect(() => {
    if (!macroId) return;
    return onExtensionEvent((e) => {
      if (e.type === "RUN_PROGRESS" && e.macroId === macroId) setProgress(e);
    });
  }, [macroId]);
  return progress;
}
